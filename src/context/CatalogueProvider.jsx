import { useEffect, useState } from 'react';
import { CatalogueContext } from './catalogue-context';
import { loadCatalogue } from '../lib/catalogue-api';
export default function CatalogueProvider({ children }) {
  const [state, setState] = useState({ categories: [], products: [], loading: true, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    loadCatalogue(controller.signal).then((data) => {
      if (!controller.signal.aborted) setState({ ...data, loading: false, error: null });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ categories: [], products: [], loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [attempt]);
  const retry = () => { setState((prev) => ({ ...prev, loading: true, error: null })); setAttempt((n) => n + 1); };
  return <CatalogueContext.Provider value={{ ...state, retry }}>{children}</CatalogueContext.Provider>;
}
