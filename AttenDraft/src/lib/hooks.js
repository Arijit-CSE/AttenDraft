import { useCallback, useEffect, useRef, useState } from 'react';

// Fetch helper with loading / error / reload. `fn` receives an AbortSignal.
export function useFetch(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const fnRef = useRef(fn); fnRef.current = fn;
  const seq = useRef(0);
  const run = useCallback(async ({ silent = false } = {}) => {
    const id = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ data: silent ? s.data : null, error, loading: false }));
    }
  }, []);
  useEffect(() => { if (enabled) run(); else setState({ data: null, error: null, loading: false }); }, [enabled, run, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload: run, setData };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useTitle(t) { useEffect(() => { document.title = t ? `${t} · AttenDraft` : 'AttenDraft'; }, [t]); }

// Small form state helper: values, setters, per-field errors and a submit wrapper that surfaces server messages.
import { useState as _useState } from 'react';
export function useForm(initial, validate) {
  const [values, setValues] = _useState(initial);
  const [errors, setErrors] = _useState({});
  const [formError, setFormError] = _useState('');
  const [busy, setBusy] = _useState(false);
  const set = (k) => (e) => { const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e; setValues((s) => ({ ...s, [k]: v })); if (errors[k]) setErrors((x) => ({ ...x, [k]: '' })); };
  const submit = (fn) => async (e) => {
    e?.preventDefault?.(); setFormError('');
    const ve = validate ? validate(values) : {}; setErrors(ve); if (Object.keys(ve).length) return;
    setBusy(true);
    try { await fn(values); } catch (x) { setErrors((p) => ({ ...p, ...(x.fieldErrors || {}) })); setFormError(x.message || 'Something went wrong.'); } finally { setBusy(false); }
  };
  return { values, setValues, set, errors, setErrors, formError, setFormError, busy, submit };
}
