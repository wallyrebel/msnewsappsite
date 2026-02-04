/**
 * Cloudflare Pages Function: /api/latest
 * Aggregates RSS feeds from Mississippi News Group publications
 * 
 * Returns JSON array of latest articles with:
 * - title, link, isoDate, sourceSite, imageUrl
 */

// All WordPress RSS feed URLs
const FEED_URLS = [
    'https://alcornnewsms.com/feed',
    'https://alcornsportsms.com/feed',
    'https://bentonsportsms.com/feed',
    'https://mississippideltareport.com/feed',
    'https://desotocountynews.com/feed',
    'https://leesportsms.com/feed',
    'https://oxfordmsnews.com/feed',
    'https://pontotocnews.com/feed',
    'https://prentissnews.com/feed',
    'https://prentisssportsms.com/feed',
    'https://msnewsgroup.com/feed',
    'https://sportsmississippi.com/feed',
    'https://tippahnews.com/feed',
    'https://tippahsports.com/feed',
    'https://newstupelo.com/feed',
    'https://unionnewsms.com/feed',
    'https://unionsportsms.com/feed',
    'https://rctv19.com/feed'
];

const MAX_ITEMS = 30;

/**
 * Parse XML RSS feed and extract items
 * @param {string} xml - Raw XML string
 * @param {string} feedUrl - Source feed URL
 * @returns {Array} Parsed items
 */
function parseRSS(xml, feedUrl) {
    const items = [];
    const sourceSite = feedUrl.replace('/feed', '').replace('https://', 'https://');

    // Extract items using regex (lightweight, no dependencies)
    const itemMatches = xml.match(/<item[^>]*>[\s\S]*?<\/item>/gi) || [];

    for (const itemXml of itemMatches) {
        try {
            const title = extractTag(itemXml, 'title');
            const link = extractTag(itemXml, 'link');
            const pubDate = extractTag(itemXml, 'pubDate');
            const imageUrl = extractImage(itemXml);

            if (title && link) {
                items.push({
                    title: decodeEntities(title),
                    link: link.trim(),
                    isoDate: pubDate ? new Date(pubDate).toISOString() : null,
                    sourceSite,
                    imageUrl
                });
            }
        } catch (e) {
            // Skip malformed items
            continue;
        }
    }

    return items;
}

/**
 * Extract content from XML tag
 * @param {string} xml - XML string
 * @param {string} tag - Tag name
 * @returns {string|null} Tag content
 */
function extractTag(xml, tag) {
    // Try CDATA first
    const cdataRegex = new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>`, 'i');
    const cdataMatch = xml.match(cdataRegex);
    if (cdataMatch) return cdataMatch[1];

    // Try regular content
    const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
    const match = xml.match(regex);
    return match ? match[1].trim() : null;
}

/**
 * Extract image URL from RSS item
 * Priority: media:content > enclosure > content:encoded img > description img
 * @param {string} xml - Item XML
 * @returns {string|null} Image URL
 */
function extractImage(xml) {
    // 1. media:content
    const mediaMatch = xml.match(/<media:content[^>]+url=["']([^"']+)["'][^>]*>/i);
    if (mediaMatch) return mediaMatch[1];

    // 2. enclosure with image type
    const enclosureMatch = xml.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]+url=["']([^"']+)["'][^>]*>/i);
    if (enclosureMatch) return enclosureMatch[1];

    // Also check url before type
    const enclosureMatch2 = xml.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\/[^"']+["'][^>]*>/i);
    if (enclosureMatch2) return enclosureMatch2[1];

    // 3. First img in content:encoded
    const contentEncoded = extractTag(xml, 'content:encoded');
    if (contentEncoded) {
        const imgMatch = contentEncoded.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
        if (imgMatch) return imgMatch[1];
    }

    // 4. First img in description
    const description = extractTag(xml, 'description');
    if (description) {
        const imgMatch = description.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
        if (imgMatch) return imgMatch[1];
    }

    return null;
}

/**
 * Decode common HTML entities
 * @param {string} str - String with entities
 * @returns {string} Decoded string
 */
function decodeEntities(str) {
    if (!str) return '';
    return str
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&#8217;/g, "'")
        .replace(/&#8216;/g, "'")
        .replace(/&#8220;/g, '"')
        .replace(/&#8221;/g, '"')
        .replace(/&#8211;/g, '–')
        .replace(/&#8212;/g, '—');
}

/**
 * Fetch a single feed with timeout
 * @param {string} url - Feed URL
 * @returns {Promise<Array>} Items or empty array on error
 */
async function fetchFeed(url) {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout

        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'MississippiNewsApp/1.0',
                'Accept': 'application/rss+xml, application/xml, text/xml'
            }
        });

        clearTimeout(timeout);

        if (!response.ok) {
            console.error(`Feed error ${url}: ${response.status}`);
            return [];
        }

        const xml = await response.text();
        return parseRSS(xml, url);

    } catch (error) {
        console.error(`Feed fetch failed ${url}:`, error.message);
        return [];
    }
}

/**
 * Main handler
 */
export async function onRequestGet(context) {
    try {
        // Fetch all feeds in parallel
        const feedPromises = FEED_URLS.map(fetchFeed);
        const feedResults = await Promise.all(feedPromises);

        // Flatten and deduplicate by link
        const seen = new Set();
        const allItems = [];

        for (const items of feedResults) {
            for (const item of items) {
                if (!seen.has(item.link)) {
                    seen.add(item.link);
                    allItems.push(item);
                }
            }
        }

        // Sort by date (newest first)
        allItems.sort((a, b) => {
            if (!a.isoDate) return 1;
            if (!b.isoDate) return -1;
            return new Date(b.isoDate) - new Date(a.isoDate);
        });

        // Limit results
        const results = allItems.slice(0, MAX_ITEMS);

        return new Response(JSON.stringify(results), {
            headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400',
                'Access-Control-Allow-Origin': '*'
            }
        });

    } catch (error) {
        console.error('API error:', error);
        return new Response(JSON.stringify({ error: 'Failed to fetch articles' }), {
            status: 500,
            headers: {
                'Content-Type': 'application/json'
            }
        });
    }
}
