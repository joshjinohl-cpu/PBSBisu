"use client";

import { cloneElement, useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

function FieldHint({ id, helper, error, visible }) {
  if (!visible || (!helper && !error)) return null;
  return (
    <p id={`${id}-hint`} className={`signup-field-hint${error ? " is-error" : ""}`}>
      {error || helper}
    </p>
  );
}

export function FormField({
  id,
  label,
  helper,
  error,
  focused,
  onFocus,
  onBlur,
  children,
  className = "",
}) {
  const showHint = Boolean(error || focused);
  const describedBy = showHint && (helper || error) ? `${id}-hint` : undefined;
  const control = cloneElement(children, {
    "aria-describedby": describedBy,
    onFocus: (event) => {
      children.props.onFocus?.(event);
      onFocus?.(event);
    },
    onBlur: (event) => {
      children.props.onBlur?.(event);
      onBlur?.(event);
    },
  });

  return (
    <div className={`signup-field ${className}`.trim()}>
      <label htmlFor={id}>{label}</label>
      {control}
      <FieldHint id={id} helper={helper} error={error} visible={showHint} />
    </div>
  );
}

export function PasswordInput({
  value,
  onChange,
  disabled,
  focused,
  onFocus,
  onBlur,
  error,
}) {
  const [visible, setVisible] = useState(false);
  const showHint = Boolean(error || focused);

  return (
    <div className="signup-field">
      <label htmlFor="password">Password</label>
      <div className="signup-password-control">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder="Enter your password"
          required
          minLength={6}
          disabled={disabled}
          aria-describedby={showHint ? "password-hint" : undefined}
        />
        <button
          type="button"
          className="signup-password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <FieldHint
        id="password"
        helper="At least 6 characters."
        error={error}
        visible={showHint}
      />
    </div>
  );
}

export function OptionalNameFields({ formData, onChange, disabled, focusedField, onFocus, onBlur }) {
  const hasExistingValue = Boolean(formData.mname || formData.ext);
  const [expanded, setExpanded] = useState(hasExistingValue);

  useEffect(() => {
    if (hasExistingValue) setExpanded(true);
  }, [hasExistingValue]);

  return (
    <div className="signup-optional-name-group">
      <button
        type="button"
        className="signup-optional-toggle"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
      >
        {expanded ? "\u2212 Hide middle name / suffix" : "+ Add middle name / suffix"}
      </button>
      <div className={`signup-optional-fields${expanded ? " is-expanded" : ""}`}>
        <div className="signup-optional-fields-inner">
          <div className="signup-field-pair">
            <FormField
              id="mname"
              label="Middle name (optional)"
              focused={focusedField === "mname"}
              onFocus={() => onFocus("mname")}
              onBlur={() => onBlur("mname")}
            >
              <input id="mname" name="mname" value={formData.mname} onChange={onChange} placeholder="Middle name" disabled={disabled} />
            </FormField>
            <FormField
              id="ext"
              label="Suffix (optional)"
              focused={focusedField === "ext"}
              onFocus={() => onFocus("ext")}
              onBlur={() => onBlur("ext")}
            >
              <input id="ext" name="ext" value={formData.ext} onChange={onChange} placeholder="Jr., Sr., III" disabled={disabled} />
            </FormField>
          </div>
        </div>
      </div>
    </div>
  );
}
