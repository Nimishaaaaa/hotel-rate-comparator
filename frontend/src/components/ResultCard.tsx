import type { Offer } from '../api';
import { formatPrice } from '../format';

interface Props {
  bestDeal: Offer;
  otherSupplierCheapest: Offer | null;
  nights: number;
  checkInLabel: string;
  checkOutLabel: string;
}

function nightsLabel(nights: number): string {
  return nights === 1 ? '1 night' : `${nights} nights`;
}

function ComparisonLine({ bestDeal, other }: { bestDeal: Offer; other: Offer }) {
  const difference = other.price - bestDeal.price;
  return (
    <p className="comparison">
      Supplier {other.supplier}'s cheapest: <strong>{formatPrice(other.price)}</strong> ({other.name})
      {difference > 0 ? (
        <span className="saving"> · you save {formatPrice(difference)}</span>
      ) : (
        <span> · same price, Supplier {bestDeal.supplier} shown first</span>
      )}
    </p>
  );
}

export default function ResultCard({ bestDeal, otherSupplierCheapest, nights, checkInLabel, checkOutLabel }: Props) {
  return (
    <article className="hotel-card">
      <div className="hotel-image" aria-hidden="true">
        {bestDeal.name.charAt(0)}
      </div>

      <div className="hotel-info">
        <span className="badge">Best deal</span>
        <h2 className="hotel-name">{bestDeal.name}</h2>
        <p className="muted">
          {checkInLabel} – {checkOutLabel} · {nightsLabel(nights)}
        </p>
        <p className="supplier">
          Offered by <strong>Supplier {bestDeal.supplier}</strong>
        </p>
      </div>

      <div className="hotel-price">
        <span className="price">{formatPrice(bestDeal.price)}</span>
        <span className="muted">total for {nightsLabel(nights)}</span>
      </div>

      {otherSupplierCheapest && <ComparisonLine bestDeal={bestDeal} other={otherSupplierCheapest} />}
    </article>
  );
}
