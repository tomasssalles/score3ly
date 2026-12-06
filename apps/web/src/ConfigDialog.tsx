import { unusableMark } from "./pipeline";
import { useState } from "react";
import { FieldPicker } from "./fieldList";
import type { ConfigContext, ConfigField, ConfigValues, StepConfig } from "./steps";
import { Dialog, useDialog } from "./ui/Dialog";
import { selectOnFocus } from "./ui/selectOnFocus";
import { Swatches } from "./ui/Swatches";

// A stage's config (docs/project-view.md, "Change config"): the form its step declares (steps.ts). An LLM stage's form
// has its model config, with "Apply to the remaining stages planned in this pipeline" grouped under it: ticked, the LLM
// stages after this one get the same model config, and nothing else in their configs changes (docs/llm.md). `onClose`
// when it closes, after `onSave` or not.
export function ConfigDialog({
  title,
  config,
  values: initial,
  context,
  onSave,
  onClose,
}: {
  title: string;
  config: StepConfig;
  values: ConfigValues;
  context: ConfigContext;
  onSave: (values: ConfigValues, applyModelConfigToLater: boolean) => void;
  onClose: () => void;
}) {
  const dialog = useDialog();
  // As typed: numbers are text until saved.
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(config.fields.map((f) => [f.key, String(initial[f.key] ?? "")])),
  );
  const [toLater, setToLater] = useState(false);

  const values: ConfigValues = Object.fromEntries(
    config.fields.map((f) => [f.key, f.kind === "number" ? Number(texts[f.key]) : texts[f.key].trim()]),
  );
  const empty = config.fields.find((f) => f.kind === "number" && texts[f.key].trim() === "");
  const problem = empty ? `Enter a value for "${empty.label}".` : config.check(values, context);
  // Ticked, the later stages change even if this one doesn't.
  const unchanged = config.fields.every((f) => values[f.key] === initial[f.key]) && !toLater;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (problem !== null || unchanged) return;
    onSave(values, toLater);
    dialog.close();
  }

  return (
    <Dialog handle={dialog} title={title} onSubmit={save} onClose={onClose}>
      {config.fields.map((field) => (
        <div key={field.key}>
          {field.kind === "modelConfig" ? (
            <div className="field model-config-field">
              <span>{field.label}</span>
              <FieldPicker
                value={modelConfigLabel(context.modelConfigs.find((c) => c.id === texts[field.key])) ?? "—"}
                label={field.label}
                fitted
                groups={[
                  context.modelConfigs
                    .filter((c) => !c.deleted && !c.unsupported)
                    .map((c) => ({
                      label: c.name,
                      current: c.id === texts[field.key],
                      onSelect: () => setTexts((t) => ({ ...t, [field.key]: c.id })),
                    })),
                ]}
              />
              {context.laterLlmStages > 0 && (
                <label className="field-check">
                  <input type="checkbox" checked={toLater} onChange={(e) => setToLater(e.target.checked)} />
                  Apply to the remaining stages planned in this pipeline
                </label>
              )}
            </div>
          ) : field.kind === "swatches" ? (
            <div className="field">
              <span id={`config-${field.key}-label`}>{field.label}</span>
              <Swatches
                options={(field.options ?? []).map((o) => ({ value: o.value, label: o.label, color: o.color ?? "" }))}
                value={texts[field.key]}
                onChange={(value) => setTexts((t) => ({ ...t, [field.key]: value }))}
                labelledBy={`config-${field.key}-label`}
                describedBy={fieldHint(field, texts[field.key]) ? `config-${field.key}-hint` : undefined}
              />
            </div>
          ) : field.kind === "choice" ? (
            <div className="field">
              <span>{field.label}</span>
              <FieldPicker
                value={field.options?.find((o) => o.value === texts[field.key])?.label ?? texts[field.key]}
                label={field.label}
                groups={[
                  (field.options ?? []).map((o) => ({
                    label: o.label,
                    current: o.value === texts[field.key],
                    onSelect: () => setTexts((t) => ({ ...t, [field.key]: o.value })),
                  })),
                ]}
              />
            </div>
          ) : (
            <label className="field">
              {field.label}
              <input
                type={field.kind}
                inputMode={field.kind === "number" ? "decimal" : undefined}
                {...(field.kind === "number" ? selectOnFocus : {})}
                autoComplete="off"
                spellCheck={false}
                placeholder={field.placeholder}
                min={field.min}
                max={field.max}
                step={field.step}
                value={texts[field.key]}
                onChange={(e) => setTexts((t) => ({ ...t, [field.key]: e.target.value }))}
                aria-describedby={field.hint ? `config-${field.key}-hint` : undefined}
              />
            </label>
          )}
          {fieldHint(field, texts[field.key]) && (
            <p id={`config-${field.key}-hint`} className="field-hint">
              {fieldHint(field, texts[field.key])}
            </p>
          )}
        </div>
      ))}
      <p className="field-message error-text" role="alert">
        {problem}
      </p>
      <div className="dialog-buttons">
        <button type="button" className="button-secondary" onClick={() => dialog.close()}>
          Cancel
        </button>
        <button type="submit" className="button-primary" disabled={problem !== null || unchanged}>
          Save
        </button>
      </div>
    </Dialog>
  );
}

// A model config as the picker shows it: its name, marked if it was deleted or isn't supported (docs/llm.md).
function modelConfigLabel(config: { name: string; deleted: boolean; unsupported: boolean } | undefined): string | undefined {
  return config && `${config.name}${unusableMark(config)}`;
}

// What the hint under a field says: the field's, then the picked option's, if it has one (the overlay colors: when to
// pick it).
function fieldHint(field: ConfigField, value: string): string {
  const option = field.kind === "choice" || field.kind === "swatches" ? field.options?.find((o) => o.value === value)?.hint : undefined;
  return [field.hint, option].filter(Boolean).join(" ");
}
