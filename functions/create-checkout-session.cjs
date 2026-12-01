const { Pool } = require('pg');
const Stripe = require('stripe');
const { ensurePaymentSchema } = require('../lib/payment-schema.cjs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.NEON_DATABASE_URL,
    ssl: {
        rejectUnauthorized: true
    }
});

const stripe = process.env.STRIPE_SECRET_KEY
    ? Stripe(process.env.STRIPE_SECRET_KEY)
    : null;

const APP_BASE_URL = (process.env.PUBLIC_SITE_URL || process.env.URL || 'https://learn-hanverse.netlify.app').replace(/\/+$/, '');


/* ============================================================
   HANVERSE PLANS
============================================================ */

const PLANS = {

    yct: {
        name: 'HanVerse YCT Course',
        description:
            'YCT learning with structured lessons, videos, practice and progress tracking.',
        amount: 4,
        stripeAmount: 400,
        currency: 'usd'
    },

    premium: {
        name: 'HanVerse Premium',
        description:
            'Full HanVerse learning access including courses, videos, worksheets, achievements and premium features.',
        amount: 10,
        stripeAmount: 1000,
        currency: 'usd'
    }

};


/* ============================================================
   RESPONSE HELPER
============================================================ */

function json(statusCode, data) {

    return {

        statusCode,

        headers: {
            'Content-Type': 'application/json'
        },

        body: JSON.stringify(data)

    };

}


/* ============================================================
   HANDLER
============================================================ */

exports.handler = async (event) => {

    if (event.httpMethod !== 'POST') {

        return json(405, {
            success: false,
            error: 'Method not allowed'
        });

    }

    if (!stripe) {
        return json(503, { success: false, error: 'Payments are not configured on this server.' });
    }


    try {

        /* ====================================================
           PARSE REQUEST
        ==================================================== */

        let body;

        try {

            body = JSON.parse(
                event.body || '{}'
            );

        } catch (error) {

            return json(400, {

                success: false,

                error:
                    'Invalid JSON request'

            });

        }


        /* ====================================================
           AUTH — the user identity comes from the signed JWT
           (HS256), never from the request body. A client-provided
           userId can no longer attach a checkout to someone else.
        ==================================================== */

        const authHeader =
            event.headers && (event.headers.authorization || event.headers.Authorization);

        const token =
            authHeader && authHeader.startsWith('Bearer ')
                ? authHeader.slice(7)
                : null;

        let decodedToken = null;

        if (token) {
            try {
                const jwt = require('jsonwebtoken');
                const secret = process.env.JWT_SECRET;
                if (secret) {
                    decodedToken = jwt.verify(token, secret, { algorithms: ['HS256'] });
                }
            } catch (verifyError) {
                decodedToken = null;
            }
        }

        const userId =
            decodedToken && (decodedToken.user_id || decodedToken.id)
                ? decodedToken.user_id || decodedToken.id
                : null;

        const requestedPlan =
            body.plan;


        /* ====================================================
           VALIDATE USER
        ==================================================== */

        if (!userId) {

            return json(401, {

                success: false,

                error:
                    'Sign in required'

            });

        }


        /* ====================================================
           VALIDATE PLAN
        ==================================================== */

        if (
            !requestedPlan ||
            !PLANS[requestedPlan]
        ) {

            return json(400, {

                success: false,

                error:
                    'Invalid membership plan'

            });

        }


        const selectedPlan =
            PLANS[requestedPlan];

        await ensurePaymentSchema(pool);


        /* ====================================================
           GET USER
        ==================================================== */

        const userResult =
            await pool.query(

                `
                SELECT
                    user_id,
                    email,
                    premium,
                    premium_until,
                    membership_plan,
                    membership_status,
                    trial_ends_at,
                    trial_used,
                    stripe_customer_id,
                    stripe_subscription_id,
                    is_banned,
                    COALESCE(token_version, 0) AS token_version

                FROM users

                WHERE user_id = $1

                LIMIT 1
                `,

                [userId]

            );


        if (
            userResult.rows.length === 0
        ) {

            return json(404, {

                success: false,

                error:
                    'User not found'

            });

        }


        const user =
            userResult.rows[0];

        if (user.is_banned) {
            return json(403, { success: false, error: 'This account cannot start a payment.' });
        }
        if (Number(decodedToken.tv || 0) !== Number(user.token_version || 0)) {
            return json(401, { success: false, error: 'Session revoked. Please sign in again.' });
        }


        /* ====================================================
           CURRENT MEMBERSHIP — shared entitlement engine
        ==================================================== */

        const { computeEntitlement } = await import('./entitlements.js');
        const entitlement = computeEntitlement(user);
        const currentPlan = entitlement.plan === 'trial' ? 'premium' : entitlement.plan;
        const membershipActive =
            entitlement.active === true &&
            entitlement.source !== 'trial' &&
            entitlement.rank > 0;

        // Active and past-due paid memberships remain protected from a
        // second subscription. A no-card trial may still be upgraded.
        if (membershipActive) {
            const planName = currentPlan === 'yct' ? 'YCT Course' : 'Premium';
            return json(409, {
                success: false,
                code: 'ACTIVE_MEMBERSHIP',
                current_plan: currentPlan,
                requested_plan: requestedPlan,
                error: `You already have an active ${planName} membership. Only one paid membership can be active at a time.`
            });
        }


        /* ====================================================
           STRIPE CUSTOMER
        ==================================================== */

        let customerId =
            user.stripe_customer_id ||
            null;


        if (!customerId) {

            const customer =
                await stripe.customers.create({

                    email:
                        user.email,

                    metadata: {

                        userId:
                            String(user.user_id)

                    }

                });


            customerId =
                customer.id;


            await pool.query(

                `
                UPDATE users

                SET
                    stripe_customer_id = $1,
                    updated_at = NOW()

                WHERE user_id = $2
                `,

                [
                    customerId,
                    userId
                ]

            );

        }


        /* ====================================================
           STRIPE CHECKOUT
        ==================================================== */

        const session =
            await stripe.checkout.sessions.create({

                mode:
                    'subscription',

                customer:
                    customerId,

                payment_method_types:
                    ['card'],

                line_items: [

                    {

                        price_data: {

                            currency:
                                selectedPlan.currency,

                            product_data: {

                                name:
                                    selectedPlan.name,

                                description:
                                    selectedPlan.description

                            },

                            recurring: {

                                interval:
                                    'month'

                            },

                            unit_amount:
                                selectedPlan.stripeAmount

                        },

                        quantity: 1

                    }

                ],


                /* ==========================================
                   CHECKOUT METADATA
                ========================================== */

                metadata: {

                    userId:
                        String(user.user_id),

                    plan:
                        requestedPlan

                },


                /* ==========================================
                   SUBSCRIPTION METADATA
                ========================================== */

                subscription_data: {

                    metadata: {

                        userId:
                            String(user.user_id),

                        plan:
                            requestedPlan

                    },

                    /* 7-day trial. The card is collected up front and
                       authorised for $0 to prove it is valid; the first
                       real charge lands on day 7 unless the learner
                       cancels before then. */
                    trial_period_days: 7,

                    trial_settings: {

                        end_behavior: {

                            missing_payment_method:
                                'cancel'

                        }

                    }

                },

                /* Collect a card even though the trial is free, so the
                   $0 authorisation can run and the renewal has a
                   payment method on file. */
                payment_method_collection:
                    'always',


                success_url:
                    APP_BASE_URL + '/payment.html?payment=success&plan='
                    + encodeURIComponent(
                        requestedPlan
                    ),


                cancel_url:
                    APP_BASE_URL + '/payment.html?payment=cancelled'

            });


        /* ====================================================
           SAVE CHECKOUT TO PAYMENTS
           
           IMPORTANT:
           Your existing table uses `amount`,
           not `amount_cents`.
        ==================================================== */

        await pool.query(

            `
            INSERT INTO payments (

                stripe_customer_id,

                stripe_checkout_session_id,

                plan,

                amount,

                currency,

                status,

                user_id,

                created_at,

                updated_at

            )

            VALUES (

                $1,
                $2,
                $3,
                $4,
                $5,
                $6,
                $7,
                NOW(),
                NOW()

            )
            `,

            [

                customerId,

                session.id,

                requestedPlan,

                selectedPlan.amount,

                selectedPlan.currency,

                'checkout_created',

                user.user_id

            ]

        );


        /* ====================================================
           SUCCESS
        ==================================================== */

        return json(200, {

            success: true,

            url:
                session.url,

            plan:
                requestedPlan,

            amount:
                selectedPlan.amount,

            currency:
                selectedPlan.currency

        });


    }

    catch (error) {

        console.error(
            'Create checkout session error:',
            error
        );


        return json(500, {

            success: false,

            error:
                error.message ||
                'Unable to create checkout session'

        });

    }

};
