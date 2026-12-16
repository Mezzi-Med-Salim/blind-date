import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Binds a dialog's open state to a URL search param (e.g. ?new=1) so quick actions
 * and the "+" menu can open a page's modal directly.
 */
export function useDialogParam(param: string): [boolean, (open: boolean) => void] {
  const [params, setParams] = useSearchParams();
  const open = params.get(param) === '1';
  const setOpen = useCallback(
    (next: boolean) => {
      setParams(
        (prev) => {
          const copy = new URLSearchParams(prev);
          if (next) copy.set(param, '1');
          else copy.delete(param);
          return copy;
        },
        { replace: true },
      );
    },
    [param, setParams],
  );
  return [open, setOpen];
}
