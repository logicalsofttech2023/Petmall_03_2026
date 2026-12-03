import { FiArrowRight } from "react-icons/fi";

const Button = ({
  children,
  loading = false,
  disabled = false,
  className = "",
  showArrow = true,
  ...props
}) => {
  return (
    <button
      disabled={loading || disabled}
      className={`
        group
        relative
        flex
        h-14
        w-full
        items-center
        justify-center
        rounded-2xl
        bg-gradient-to-r
        from-yellow-400
        to-yellow-500
        font-semibold
        text-lg
        text-black
        shadow-lg
        transition-all
        duration-300
        hover:scale-[1.01]
        hover:shadow-xl
        active:scale-[0.98]
        disabled:cursor-not-allowed
        disabled:opacity-60
        ${className}
      `}
      {...props}
    >
      {loading ? (
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-[3px] border-black border-t-transparent"></div>
          Loading...
        </div>
      ) : (
        <>
          <span>{children}</span>

          {showArrow && (
            <FiArrowRight
              size={22}
              className="
                absolute
                right-6
                transition-transform
                duration-300
                group-hover:translate-x-1
              "
            />
          )}
        </>
      )}
    </button>
  );
};

export default Button;