import React, { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";

const Input = React.forwardRef(
  (
    {
      label,
      error,
      required = false,
      leftIcon,
      rightIcon,
      className = "",
      type = "text",
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = type === "password";

    return (
      <div className="w-full">

        {label && (
          <label className="mb-3 block text-[12px] font-semibold text-slate-800">
            {label}
            {required && (
              <span className="ml-1 text-red-500">*</span>
            )}
          </label>
        )}

        <div
          className={`
          group
          flex
          h-12
          items-center
          rounded-xl
          border
          bg-white
          transition-all
          duration-300

          ${error
              ? "border-red-400 ring-4 ring-red-100"
              : `
              border-slate-200
              hover:border-yellow-300
              focus-within:border-yellow-400
              focus-within:ring-4
              focus-within:ring-yellow-100
            `
            }
          `}
        >

          {leftIcon && (
            <div
              className="
              pl-5
              text-slate-400
              transition
              group-focus-within:text-yellow-500
              "
            >
              {React.cloneElement(leftIcon, {
                size: 16,
              })}
            </div>
          )}

          <input
            ref={ref}
            type={
              isPassword
                ? showPassword
                  ? "text"
                  : "password"
                : type
            }
            className={`
              h-full
              w-full
              bg-transparent
              px-4
              text-[8px]
              text-slate-700
              outline-none
              placeholder:text-slate-400
              ${className}
            `}
            {...props}
          />

          {isPassword ? (
            <button
              type="button"
              onClick={() =>
                setShowPassword(!showPassword)
              }
              className="
              flex
              h-full
              items-center
              px-5
              text-slate-400
              transition
              hover:text-yellow-500
              "
            >
              {showPassword ? (
                <FiEyeOff size={22} />
              ) : (
                <FiEye size={22} />
              )}
            </button>
          ) : (
            rightIcon && (
              <div className="pr-5">
                {rightIcon}
              </div>
            )
          )}
        </div>

        {error && (
          <p className="mt-2 text-sm text-red-500">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";

export default Input;