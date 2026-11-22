import { useState } from 'react';
import { changeCatalogueField } from '../../lib/admin-form-state.js';
import { useCatalogue } from '../../context/catalogue-context';
import { adminRequest, useAdminData } from '../../lib/admin-api';
import {
    PageTitle,
    Filters,
    Pager,
    LoadingState,
    Empty,
    Facts,
    Notice,
    inputStyle,
    buttonStyle
} from './AdminUI';

function EntryForm({
    kind,
    entry,
    categories,
    onSaved,
    onCancel
}) {
    const empty = {
        name: '',
        slug: '',
        representativeImage: '',
        image: '',
        sortOrder: 0,
        categoryId: '',
        subcategoryId: '',
        commonName: '',
        description: ''
    };

    const [fields, setFields] = useState({
        ...empty,
        ...entry
    });

    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [slugEdited, setSlugEdited] = useState(false);

    const subcategories = categories.flatMap((c) =>
        (c.subcategories || []).map((s) => ({
            ...s,
            categoryName: c.name
        }))
    );

    const change = (name, value) => {
        if (name === 'slug') setSlugEdited(true);
        setFields((v) => changeCatalogueField(v, name, value, {editing: Boolean(entry), slugEdited}));
    };

    return (
        <form
            className="bg-white border border-green-300 rounded-2xl p-5 sm:p-6 space-y-4 mb-6"
            onSubmit={async (e) => {
                e.preventDefault();

                if (busy) return;

                setBusy(true);
                setError('');

                try {
                    const base = {
                        name: fields.name,
                        slug: fields.slug,
                        note
                    };

                    const body =
                        kind === 'categories'
                            ? {
                                ...base,
                                representativeImage: fields.representativeImage,
                                sortOrder: Number(fields.sortOrder)
                            }
                            : kind === 'subcategories'
                                ? {
                                    ...base,
                                    image: fields.image,
                                    sortOrder: Number(fields.sortOrder),
                                    categoryId: fields.categoryId
                                }
                                : {
                                    ...base,
                                    description: fields.description,
                                    commonName: fields.commonName,
                                    representativeImage: fields.representativeImage,
                                    subcategoryId: fields.subcategoryId
                                };

                    if (entry) {
                        body.expectedUpdatedAt = entry.updatedAt;
                    }

                    await adminRequest(
                        `/catalogue/${kind}${entry ? `/${entry.id}` : ''}`,
                        {
                            method: entry ? 'PATCH' : 'POST',
                            body
                        }
                    );

                    await onSaved();
                } catch (e) {
                    setError(e.message);
                } finally {
                    setBusy(false);
                }
            }}
        >
            <h2 className="text-xl font-bold">
                {entry ? 'Edit entry' : 'Add catalogue entry'}
            </h2>

            <fieldset
                disabled={busy}
                className="space-y-4"
            >
                <div className="grid sm:grid-cols-2 gap-4">
                    <label className="text-sm font-medium">
                        Name *
                        <input
                            required
                            minLength={2}
                            maxLength={120}
                            className={`${inputStyle} mt-1`}
                            value={fields.name}
                            onChange={(e) =>
                                change('name', e.target.value)
                            }
                        />
                    </label>

                    <label className="text-sm font-medium">
                        URL slug *
                        <input
                            required
                            maxLength={180}
                            pattern="[a-z0-9]+(-[a-z0-9]+)*"
                            className={`${inputStyle} mt-1`}
                            value={fields.slug}
                            onChange={(e) =>
                                change('slug', e.target.value)
                            }
                        />
                    </label>
                </div>

                {entry && (
                    <p className="text-xs text-amber-800">
                        Changing the slug changes this entry’s public URL.
                        Keep it unchanged to preserve existing links.
                    </p>
                )}

                {kind === 'subcategories' && (
                    <label className="block text-sm font-medium">
                        Category *
                        <select
                            disabled={!!entry}
                            required
                            className={`${inputStyle} mt-1`}
                            value={fields.categoryId}
                            onChange={(e) =>
                                change('categoryId', e.target.value)
                            }
                        >
                            <option value="">
                                Choose category
                            </option>

                            {categories.map((c) => (
                                <option
                                    key={c.id}
                                    value={c.id}
                                >
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>
                )}

                {kind === 'products' && (
                    <>
                        <label className="block text-sm font-medium">
                            Category / subcategory *
                            <select
                                disabled={!!entry}
                                required
                                className={`${inputStyle} mt-1`}
                                value={fields.subcategoryId}
                                onChange={(e) =>
                                    change('subcategoryId', e.target.value)
                                }
                            >
                                <option value="">
                                    Choose subcategory
                                </option>

                                {subcategories.map((s) => (
                                    <option
                                        key={s.id}
                                        value={s.id}
                                    >
                                        {s.categoryName} / {s.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="block text-sm font-medium">
                            Common name
                            <input
                                maxLength={150}
                                className={`${inputStyle} mt-1`}
                                value={fields.commonName || ''}
                                onChange={(e) =>
                                    change('commonName', e.target.value)
                                }
                            />
                        </label>

                        <label className="block text-sm font-medium">
                            Description *
                            <textarea
                                required
                                minLength={10}
                                maxLength={10000}
                                className={`${inputStyle} mt-1`}
                                value={fields.description}
                                onChange={(e) =>
                                    change('description', e.target.value)
                                }
                            />
                        </label>
                    </>
                )}

                <label className="block text-sm font-medium">
                    Representative image path or HTTPS URL
                    <input
                        maxLength={2048}
                        className={`${inputStyle} mt-1`}
                        value={
                            (kind === 'subcategories'
                                ? fields.image
                                : fields.representativeImage) || ''
                        }
                        onChange={(e) =>
                            change(
                                kind === 'subcategories'
                                    ? 'image'
                                    : 'representativeImage',
                                e.target.value
                            )
                        }
                    />
                </label>

                <p className="text-xs text-stone-500">
                    This is a shared catalogue illustration.
                    Seller listing photos and videos still require live capture.
                </p>

                {kind !== 'products' && (
                    <label className="block text-sm font-medium">
                        Display order
                        <input
                            type="number"
                            min={0}
                            max={10000}
                            required
                            className={`${inputStyle} mt-1`}
                            value={fields.sortOrder}
                            onChange={(e) =>
                                change('sortOrder', e.target.value)
                            }
                        />
                    </label>
                )}

                <label className="block text-sm font-medium">
                    Reason for this change *
                    <textarea
                        required
                        minLength={3}
                        maxLength={2000}
                        className={`${inputStyle} mt-1`}
                        value={note}
                        onChange={(e) =>
                            setNote(e.target.value)
                        }
                    />
                </label>

                <Notice error>
                    {error}
                </Notice>

                <div className="flex gap-4">
                    <button className={buttonStyle}>
                        {busy ? 'Saving…' : 'Save catalogue entry'}
                    </button>

                    <button
                        type="button"
                        className="underline"
                        onClick={onCancel}
                    >
                        Cancel
                    </button>
                </div>
            </fieldset>
        </form>
    );
}

function Entries({ kind }) {
    const { categories, retry } = useCatalogue();

    const [page, setPage] = useState(1);
    const [q, setQ] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const state = useAdminData(
        `/catalogue/${kind}?${new URLSearchParams({ page, q })}`,
        attempt
    );

    const parent = (row) =>
        kind === 'subcategories'
            ? categories.find(
                (c) => c.id === row.categoryId
            )?.name
            : categories
                .flatMap((c) =>
                    (c.subcategories || []).map((s) => ({
                        ...s,
                        categoryName: c.name
                    }))
                )
                .find((s) => s.id === row.subcategoryId);

    return (
        <>
            <Notice>
                {message}
            </Notice>

            <Notice error>
                {error}
            </Notice>

            <div className="flex justify-end mb-4">
                <button
                    className={buttonStyle}
                    onClick={() => {
                        setEditing({});
                        setDeleting(null);
                    }}
                >
                    Add {
                        kind === 'products'
                            ? 'catalogue product'
                            : kind === 'subcategories'
                                ? 'subcategory'
                                : 'category'
                    }
                </button>
            </div>

            {editing && (
                <EntryForm
                    key={editing.id || 'new'}
                    kind={kind}
                    entry={editing.id ? editing : null}
                    categories={categories}
                    onCancel={() => setEditing(null)}
                    onSaved={async () => {
                        setEditing(null);
                        setMessage('Catalogue saved.');
                        setAttempt((n) => n + 1);
                        retry();
                    }}
                />
            )}

            <Filters
                onSearch={(v) => {
                    setQ(v);
                    setPage(1);
                }}
                placeholder="Search catalogue names"
            />

            <LoadingState
                state={state}
                retry={() => setAttempt((n) => n + 1)}
            />

            <div className="space-y-4">
                {state.data?.map((row) => (
                    <article
                        key={row.id}
                        className="bg-white border border-stone-200 rounded-xl p-5"
                    >
                        <h2 className="text-lg font-bold">
                            {row.name}
                        </h2>

                        <Facts
                            items={[
                                ["Slug", row.slug],
                                ["Common name", row.commonName],
                                [
                                    "Category",
                                    kind === 'subcategories'
                                        ? parent(row)
                                        : parent(row)?.categoryName
                                ],
                                [
                                    "Subcategory",
                                    kind === 'products'
                                        ? parent(row)?.name
                                        : null
                                ]
                            ]}
                        />

                        {row.description && (
                            <p className="text-sm text-stone-600 mb-4 line-clamp-3">
                                {row.description}
                            </p>
                        )}

                        <div className="flex gap-5">
                            <button
                                className="underline text-green-800"
                                onClick={() => {
                                    setEditing(row);
                                    setDeleting(null);
                                    window.scrollTo({
                                        top: 0,
                                        behavior: 'smooth'
                                    });
                                }}
                            >
                                Edit
                            </button>

                            <button
                                className="underline text-red-700"
                                onClick={() => {
                                    setDeleting(row.id);
                                    setNote('');
                                    setError('');
                                }}
                            >
                                Delete unused entry
                            </button>
                        </div>

                        {deleting === row.id && (
                            <form
                                className="mt-4 p-4 bg-red-50 rounded-lg space-y-3"
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    setBusy(true);
                                    setError('');

                                    try {
                                        await adminRequest(
                                            `/catalogue/${kind}/${row.id}`,
                                            {
                                                method: 'DELETE',
                                                body: {
                                                    expectedUpdatedAt: row.updatedAt,
                                                    note
                                                }
                                            }
                                        );

                                        setDeleting(null);
                                        setMessage('Unused catalogue entry deleted.');
                                        setAttempt((n) => n + 1);
                                        retry();
                                    } catch (e) {
                                        setError(e.message);
                                    } finally {
                                        setBusy(false);
                                    }
                                }}
                            >
                                <p>
                                    Delete “{row.name}”? Entries linked to
                                    other records cannot be deleted.
                                </p>

                                <label className="block">
                                    Reason *
                                    <input
                                        required
                                        minLength={3}
                                        maxLength={2000}
                                        className={inputStyle}
                                        value={note}
                                        onChange={(e) =>
                                            setNote(e.target.value)
                                        }
                                    />
                                </label>

                                <button
                                    disabled={busy}
                                    className="rounded-lg bg-red-700 text-white px-4 py-2"
                                >
                                    Confirm deletion
                                </button>

                                <button
                                    type="button"
                                    className="underline ml-4"
                                    onClick={() => setDeleting(null)}
                                >
                                    Cancel
                                </button>
                            </form>
                        )}
                    </article>
                ))}
            </div>

            {state.data?.length === 0 && (
                <Empty />
            )}

            <Pager
                pagination={state.pagination}
                onPage={setPage}
            />
        </>
    );
}

export default function AdminCatalogue() {
    const [kind, setKind] = useState('products');

    return (
        <>
            <PageTitle title="Marketplace catalogue">
                Manage shared product information and browsing categories.
                Seller prices, stock and live captures belong to individual listings.
            </PageTitle>

            <div className="flex gap-2 flex-wrap mb-6">
                {[
                    ['categories', 'Categories'],
                    ['subcategories', 'Subcategories'],
                    ['products', 'Catalogue products']
                ].map(([key, label]) => (
                    <button
                        key={key}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                            kind === key
                                ? 'bg-green-800 text-white'
                                : 'bg-white border border-stone-200'
                        }`}
                        onClick={() => setKind(key)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <Entries
                key={kind}
                kind={kind}
            />
        </>
    );
}
