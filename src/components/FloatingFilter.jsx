import {Link} from 'react-router-dom';
import Icon from './Icon';
export default function FloatingFilter(){return <Link to="/search" aria-label="Search and filter products" className="fixed right-0 bottom-20 md:top-1/2 md:bottom-auto md:-translate-y-1/2 z-30 bg-green-800 text-white p-3 rounded-l-2xl shadow-lg"><Icon name="search"/><span className="sr-only">Search and filter products</span></Link>;}
