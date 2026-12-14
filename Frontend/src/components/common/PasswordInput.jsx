import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Reusable password input with an accessible Show/Hide visibility toggle.
 */
export default function PasswordInput({
  leftIcon: LeftIcon = null,
  className = '',
  ...inputProps
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      {LeftIcon && <LeftIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />}
      <input
        {...inputProps}
        type={visible ? 'text' : 'password'}
        className={`w-full rounded-lg border border-slate-300 ${
          LeftIcon ? 'pl-9' : 'pl-3'
        } pr-10 py-2 text-sm focus:border-amber-500 focus:outline-none ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 focus:outline-none"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
