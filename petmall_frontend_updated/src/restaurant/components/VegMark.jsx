const VegMark = ({ isVeg, size = 16 }) => (
  <span
    className={`flex flex-shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${isVeg ? 'border-[#0f8a65]' : 'border-[#e43b4f]'}`}
    style={{ width: size, height: size }}
  >
    <span
      className={`rounded-full ${isVeg ? 'bg-[#0f8a65]' : 'bg-[#e43b4f]'}`}
      style={{ width: size * 0.45, height: size * 0.45 }}
    />
  </span>
);

export default VegMark;
