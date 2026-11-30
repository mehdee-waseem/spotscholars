import { useSearchParams } from 'react-router-dom';

// Filters of a long, paged list, kept in the URL. Changing a filter goes back to page 1.
export function useListParams(keys) {
  const [params, setParams] = useSearchParams();
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };
  const values = Object.fromEntries(keys.map(k => [k, params.get(k) || '']));
  return { values, set, page: Math.max(1, Number(params.get('page')) || 1), params, setParams };
}
