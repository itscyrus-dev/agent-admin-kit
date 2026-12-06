import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import { useI18n } from '@/i18n';

interface DocsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DOC_ITEM_KEYS = [
  { title: 'docs.item1.title', desc: 'docs.item1.desc' },
  { title: 'docs.item2.title', desc: 'docs.item2.desc' },
  { title: 'docs.item3.title', desc: 'docs.item3.desc' },
] as const;

export function DocsDialog({ open, onOpenChange }: DocsDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('docs.title')}</DialogTitle>
          <DialogDescription>{t('docs.description')}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {DOC_ITEM_KEYS.map((item) => (
            <div
              key={item.title}
              className="flex flex-col gap-1 rounded-xl bg-muted/60 px-3.5 py-2.5"
            >
              <span className="text-xs font-semibold text-foreground">
                {t(item.title)}
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">
                {t(item.desc)}
              </span>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3.5 py-2.5 text-xs text-muted-foreground">
            <span>{t('docs.shortcutsLabel')}</span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Kbd>⌘K</Kbd>
                <span>{t('docs.shortcut.search')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>⌥L</Kbd>
                <span>{t('docs.shortcut.lock')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>ESC</Kbd>
                <span>{t('docs.shortcut.escape')}</span>
              </span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
            {t('common.gotIt')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
