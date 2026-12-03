import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Label } from "@/components/ui/label";
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: (id: string) => ReactNode;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children(id)}
      {hint && <p className="admin-form-hint">{hint}</p>}
    </div>
  );
}
export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`shadcn-input min-h-24 resize-y text-xs ${props.className ?? ""}`}
    />
  );
}
