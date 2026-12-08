// A round badge with a member's initials. No one assigned shows a dashed circle.
import { initials } from "../labels";

type AvatarProps = { name: string | null; decorative?: boolean };

// decorative: the name is already written next to it, so screen readers skip the badge.
export function Avatar({ name, decorative = false }: AvatarProps) {
  if (decorative) {
    return (
      <span className={name ? "avatar" : "avatar empty"} aria-hidden="true">
        {name ? initials(name) : ""}
      </span>
    );
  }
  if (!name) {
    return (
      <span className="avatar empty" role="img" aria-label="No one assigned">
        <span aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="avatar" role="img" aria-label={name} title={name}>
      {initials(name)}
    </span>
  );
}
