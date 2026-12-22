import { useStore } from '@nanostores/preact';
import type { ReadableAtom } from 'nanostores';
import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';

export interface LazyModalSlotProps {
  abiertoAtom: ReadableAtom<boolean>;
  loader: () => Promise<ComponentType>;
  placeholderId?: string;
  placeholderTestId?: string;
}

export function LazyModalSlot({
  abiertoAtom,
  loader,
  placeholderId,
  placeholderTestId,
}: LazyModalSlotProps) {
  const abierto = useStore(abiertoAtom);
  const [Comp, setComp] = useState<ComponentType | null>(null);

  useEffect(() => {
    if (!abierto || Comp !== null) return;
    let cancelled = false;
    void loader().then((Loaded) => {
      if (!cancelled) {
        setComp(() => Loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [abierto, Comp, loader]);

  if (Comp !== null) {
    return <Comp />;
  }

  if (placeholderId) {
    return (
      <div
        id={placeholderId}
        data-testid={placeholderTestId ?? placeholderId}
        style={{ display: 'none' }}
      />
    );
  }

  return null;
}
