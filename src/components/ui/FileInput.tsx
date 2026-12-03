import { useId, type InputHTMLAttributes } from 'react'
import { FieldShell, type FieldProps } from './Field'
import { getControlStyles, getDescriptionId } from './fieldStyles'

type FileInputProps = FieldProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children' | 'onChange' | 'value'> & {
    /** O arquivo escolhido, ou `null` quando a escolha é desfeita. */
    onChange: (file: File | null) => void
  }

/** Campo para escolher um arquivo, com rótulo, texto de ajuda e erro. */
export function FileInput({
  label,
  hideLabel,
  helperText,
  error,
  inverted,
  id,
  className,
  onChange,
  ...rest
}: FileInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hasMessage = Boolean(error ?? helperText)

  return (
    <FieldShell
      id={inputId}
      label={label}
      hideLabel={hideLabel}
      helperText={helperText}
      error={error}
      inverted={inverted}
    >
      <input
        id={inputId}
        type="file"
        aria-invalid={error ? true : undefined}
        aria-describedby={hasMessage ? getDescriptionId(inputId) : undefined}
        className={`py-3 ${getControlStyles(error)} ${className ?? ''}`.trim()}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        {...rest}
      />
    </FieldShell>
  )
}
