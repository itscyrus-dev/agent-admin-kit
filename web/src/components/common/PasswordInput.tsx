import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { useState, type ComponentProps } from 'react';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

interface PasswordInputProps extends Omit<
  ComponentProps<typeof InputGroupInput>,
  'type'
> {
  groupClassName?: string;
}

export function PasswordInput({ groupClassName, ...inputProps }: PasswordInputProps) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  return (
    <InputGroup className={cn('h-10 rounded-xl', groupClassName)}>
      <InputGroupInput {...inputProps} type={visible ? 'text' : 'password'} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          size="icon-xs"
          aria-label={visible ? t('password.hide') : t('password.show')}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? <IconEye aria-hidden="true" /> : <IconEyeOff aria-hidden="true" />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
