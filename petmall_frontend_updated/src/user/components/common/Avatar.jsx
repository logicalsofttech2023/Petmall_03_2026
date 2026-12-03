

const Avatar = ({ src, alt = 'Avatar', initials, size = 'md', className = '' }) => {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
    xl: 'h-16 w-16 text-lg',
  };

  return (
    <div className={`inline-flex items-center justify-center rounded-full bg-gray-300 ${sizes[size] || sizes.md} ${className}`}>
      {src ? (
        <img src={src} alt={alt} className="w-full h-full rounded-full object-cover" />
      ) : (
        <span className="font-semibold text-gray-700">{initials}</span>
      )}
    </div>
  );
};


export default Avatar;
