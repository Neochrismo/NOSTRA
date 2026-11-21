export const RECENT_KEY = 'abaro.recent-products.v1',
    RECENT_LIMIT = 24,
    RECENT_TTL = 30 * 86400000;

export function recentEntries(value, now = Date.now()) {
    if (!Array.isArray(value)) {
        return [];
    }

    const seen = new Set();

    return value
        .filter(
            row =>
                row &&
                typeof row.slug === 'string' &&
                /^[a-z0-9-]{1,200}$/.test(row.slug) &&
                Number.isFinite(row.at) &&
                row.at <= now + 60000 &&
                now - row.at < RECENT_TTL &&
                !seen.has(row.slug) &&
                seen.add(row.slug)
        )
        .slice(0, RECENT_LIMIT)
        .map(({ slug, at }) => ({
            slug,
            at
        }));
}

export function addRecent(value, slug, now = Date.now()) {
    return recentEntries(
        [
            {
                slug,
                at: now
            },
            ...recentEntries(value, now).filter(
                row => row.slug !== slug
            )
        ],
        now
    );
}

const listeners = new Set();

let cached = '[]',
    storageBlocked = false;

function load() {
    if (storageBlocked) {
        return cached;
    }

    try {
        cached = JSON.stringify(
            recentEntries(
                JSON.parse(
                    localStorage.getItem(RECENT_KEY) || '[]'
                )
            )
        );
    } catch {
        storageBlocked = true;
    }

    return cached;
}

export function getRecentSnapshot() {
    return load();
}

export function subscribeRecent(fn) {
    listeners.add(fn);

    const change = e => {
        if (e.key === RECENT_KEY) {
            fn();
        }
    };

    if (typeof window !== 'undefined') {
        window.addEventListener('storage', change);
    }

    return () => {
        listeners.delete(fn);

        if (typeof window !== 'undefined') {
            window.removeEventListener('storage', change);
        }
    };
}

export function rememberProduct(slug) {
    const next = JSON.stringify(
        addRecent(
            JSON.parse(load()),
            slug
        )
    );

    if (next === cached) {
        return;
    }

    cached = next;

    try {
        localStorage.setItem(RECENT_KEY, cached);
    } catch {
        storageBlocked = true;
    }

    listeners.forEach(fn => fn());
}

export function clearRecent() {
    cached = '[]';

    try {
        localStorage.removeItem(RECENT_KEY);
    } catch {
        /* Memory is still cleared. */
    }

    listeners.forEach(fn => fn());
}

export function relatedCatalogue(products, current, limit = 8) {
    return products
        .filter(
            p =>
                p.slug !== current.slug &&
                p.categorySlug === current.subcategory.category.slug
        )
        .sort(
            (a, b) =>
                Number(
                    b.subcategorySlug === current.subcategory.slug
                ) -
                Number(
                    a.subcategorySlug === current.subcategory.slug
                ) ||
                a.name.localeCompare(b.name)
        )
        .slice(0, limit);
}