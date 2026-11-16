import { useCatalogue } from '../context/catalogue-context';
export default function CatalogueStatus() {
  const { loading, error, retry } = useCatalogue();
  if (loading) return <p role="status" className="max-w-7xl mx-auto p-8">Loading catalogue…</p>;
  if (error) return <div role="alert" className="max-w-7xl mx-auto p-8"><p>We couldn’t load the catalogue. Please check that the backend is running.</p><button onClick={retry} className="mt-3 text-green-700 underline">Try again</button></div>;
  return null;
}
