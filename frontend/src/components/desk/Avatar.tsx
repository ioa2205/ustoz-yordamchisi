import { cx } from '@/lib/cx'
import { initialsOf } from '@/lib/initials'

export type AvatarTone = 1 | 2 | 3 | 4 | 5
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

function toneFromName(name: string): AvatarTone {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash + name.charCodeAt(i)) % 5
  }
  return ((hash % 5) + 1) as AvatarTone
}

/** Person circle showing an image or initials in landing tones `1`–`5`. */
export function Avatar({
  name,
  src,
  tone,
  size = 'md',
  decorative = true,
  className,
}: {
  name: string
  src?: string | null | undefined
  tone?: AvatarTone | undefined
  size?: AvatarSize | undefined
  decorative?: boolean | undefined
  className?: string | undefined
}) {
  const resolvedTone = tone ?? toneFromName(name)
  return (
    <span
      className={cx('yd-av', className)}
      data-tone={resolvedTone}
      data-size={size === 'md' ? undefined : size}
      aria-hidden={decorative ? true : undefined}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={decorative ? '' : name} />
      ) : (
        initialsOf(name) || '·'
      )}
    </span>
  )
}

const FACE_TONES: AvatarTone[] = [2, 1, 3, 4, 5]

/** Stacked row of student avatars (`"6 need another example"`). */
export function Faces({
  names,
  max = 4,
  size = 'sm',
  className,
}: {
  names: string[]
  max?: number | undefined
  size?: 'xs' | 'sm' | undefined
  className?: string | undefined
}) {
  const shown = names.slice(0, max)
  return (
    <span className={cx('yd-faces', className)} aria-hidden="true">
      {shown.map((name, index) => (
        <Avatar
          key={`${name}-${index}`}
          name={name}
          size={size}
          tone={FACE_TONES[index % FACE_TONES.length]}
          decorative
        />
      ))}
    </span>
  )
}
