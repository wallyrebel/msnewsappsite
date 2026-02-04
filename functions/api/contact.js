/**
 * Cloudflare Pages Function: /api/contact
 * Handles contact form submissions
 * 
 * POST body: { name, email, message }
 * Returns: { success: true } or { success: false, error: string }
 */

// Simple in-memory rate limiting (resets on function cold start)
// For production, use Cloudflare KV or Durable Objects
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60000; // 1 minute
const RATE_LIMIT_MAX = 5; // 5 requests per minute per IP

/**
 * Check rate limit for IP
 * @param {string} ip - Client IP address
 * @returns {boolean} True if allowed, false if rate limited
 */
function checkRateLimit(ip) {
    const now = Date.now();
    const record = rateLimitMap.get(ip);

    if (!record) {
        rateLimitMap.set(ip, { count: 1, timestamp: now });
        return true;
    }

    // Reset window if expired
    if (now - record.timestamp > RATE_LIMIT_WINDOW) {
        rateLimitMap.set(ip, { count: 1, timestamp: now });
        return true;
    }

    // Check limit
    if (record.count >= RATE_LIMIT_MAX) {
        return false;
    }

    // Increment count
    record.count++;
    return true;
}

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid
 */
function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    // Basic email regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
}

/**
 * Sanitize string input
 * @param {string} str - Input string
 * @param {number} maxLength - Maximum length
 * @returns {string} Sanitized string
 */
function sanitize(str, maxLength = 1000) {
    if (!str || typeof str !== 'string') return '';
    return str.trim().slice(0, maxLength);
}

/**
 * Handle POST request
 */
export async function onRequestPost(context) {
    try {
        // Get client IP for rate limiting
        const clientIP = context.request.headers.get('CF-Connecting-IP') ||
            context.request.headers.get('X-Forwarded-For') ||
            'unknown';

        // Check rate limit
        if (!checkRateLimit(clientIP)) {
            return new Response(JSON.stringify({
                success: false,
                error: 'Too many requests. Please try again in a minute.'
            }), {
                status: 429,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Parse request body
        let body;
        try {
            body = await context.request.json();
        } catch {
            return new Response(JSON.stringify({
                success: false,
                error: 'Invalid request format'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Validate required fields
        const name = sanitize(body.name, 100);
        const email = sanitize(body.email, 254);
        const message = sanitize(body.message, 5000);

        if (!name) {
            return new Response(JSON.stringify({
                success: false,
                error: 'Name is required'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (!isValidEmail(email)) {
            return new Response(JSON.stringify({
                success: false,
                error: 'Valid email is required'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (!message) {
            return new Response(JSON.stringify({
                success: false,
                error: 'Message is required'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // ============================================================
        // EMAIL INTEGRATION PLACEHOLDER
        // ============================================================
        // To actually send emails, integrate one of the following:
        //
        // 1. Cloudflare Email Workers (free, sends to verified addresses)
        //    https://developers.cloudflare.com/email-routing/email-workers/
        //
        // 2. SendGrid (free tier: 100 emails/day)
        //    const sgMail = require('@sendgrid/mail');
        //    sgMail.setApiKey(context.env.SENDGRID_API_KEY);
        //    await sgMail.send({
        //      to: 'editor@tippahnews.com',
        //      from: 'noreply@mississippinewsapp.com',
        //      subject: `Contact Form: ${name}`,
        //      text: `From: ${name} (${email})\n\n${message}`
        //    });
        //
        // 3. Mailgun, Postmark, or AWS SES
        //    Similar HTTP API integration
        //
        // 4. Forward to a webhook (Zapier, Make, etc.)
        //    await fetch('https://hooks.zapier.com/...', {
        //      method: 'POST',
        //      body: JSON.stringify({ name, email, message })
        //    });
        // ============================================================

        // Log submission (visible in Cloudflare dashboard)
        console.log('Contact form submission:', {
            name,
            email,
            messageLength: message.length,
            timestamp: new Date().toISOString(),
            ip: clientIP
        });

        // Return success
        return new Response(JSON.stringify({
            success: true,
            message: 'Thank you for your message. We will respond shortly.'
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Contact form error:', error);
        return new Response(JSON.stringify({
            success: false,
            error: 'An unexpected error occurred. Please try again.'
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

/**
 * Handle OPTIONS for CORS preflight
 */
export async function onRequestOptions() {
    return new Response(null, {
        status: 204,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400'
        }
    });
}
