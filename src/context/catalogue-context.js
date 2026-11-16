import { createContext, useContext } from 'react';
export const CatalogueContext = createContext(null);
export function useCatalogue() { return useContext(CatalogueContext); }
