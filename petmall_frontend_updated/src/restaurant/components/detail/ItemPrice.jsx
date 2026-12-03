/**
 * Menu item price exactly as restaurant_get_items sends it:
 *   discount_price present -> ~~$unit_price~~  $discount_price
 *   otherwise              -> $unit_price
 */
export default function ItemPrice({ item, size = 'md' }) {
  const unit = item.unitPriceText;
  const disc = item.discountPriceText;
  const main = size === 'lg' ? 'text-[18px]' : 'text-[15.5px]';
  const struck = size === 'lg' ? 'text-[13px]' : 'text-[12.5px]';

  if (!disc) {
    return <span className={`${main} font-black text-[#0a0a0a]`}>${unit || '0.00'}</span>;
  }
  return (
    <span className="inline-flex items-baseline gap-2">
      {unit && <span className={`${struck} font-medium text-[#9a9a9a] line-through`}>${unit}</span>}
      <span className={`${main} font-black text-[#0a0a0a]`}>${disc}</span>
    </span>
  );
}
