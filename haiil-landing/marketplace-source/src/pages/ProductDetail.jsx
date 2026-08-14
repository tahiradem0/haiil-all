export default function ProductDetail({ product, navigate, addToCart, Icons }) {
  if (!product) return null;

  return (
    <>
      <button className="detail-back" onClick={() => navigate('shop')}>
        <Icons.ArrowLeft width={16} height={16} /> Back to Store
      </button>

      <div className="container" style={{ marginBottom: 40 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
          {/* Image */}
          <div style={{ background: 'var(--gray-50)', borderRadius: 'var(--radius)', overflow: 'hidden', border: '1px solid var(--gray-100)' }}>
            <img src={product.image} alt={product.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover' }} />
          </div>

          {/* Info */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.5, color: 'var(--gray-400)', marginBottom: 8 }}>
              {product.category}
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.5, marginBottom: 12 }}>{product.name}</h1>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Icons.Star width={16} height={16} style={{ color: '#F59E0B' }} />
                <span style={{ fontWeight: 700 }}>{product.rating}</span>
              </div>
              <span style={{ color: 'var(--gray-400)', fontSize: 14 }}>·</span>
              <span style={{ fontSize: 14, color: 'var(--gray-600)' }}>{product.sold.toLocaleString()}+ sold</span>
            </div>

            <p style={{ fontSize: 15, lineHeight: 1.8, color: 'var(--gray-600)', marginBottom: 24 }}>{product.description}</p>

            {/* Specs */}
            <div style={{ marginBottom: 28 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Specifications</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {(product.specs || []).map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--gray-600)' }}>
                    <Icons.Check width={14} height={14} style={{ color: 'var(--green)', flexShrink: 0 }} /> {s}
                  </div>
                ))}
              </div>
            </div>

            {/* Price & Buy */}
            <div style={{
              padding: 24, borderRadius: 'var(--radius)', background: 'var(--gray-50)',
              border: '1px solid var(--gray-100)',
            }}>
              <div style={{ fontSize: 32, fontWeight: 900, marginBottom: 4 }}>
                {product.price.toLocaleString()} <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--gray-400)' }}>ETB</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--gray-400)', marginBottom: 16 }}>Free delivery for Haiil-integrated gyms</div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button className="btn btn-primary btn-lg" style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => addToCart(product)}>
                  <Icons.ShoppingCart width={18} height={18} /> Add to Cart
                </button>
                <button className="btn btn-outline btn-lg">
                  <Icons.Heart width={18} height={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile layout override */}
      <style>{`
        @media (max-width: 768px) {
          .container > div[style*="grid-template-columns: 1fr 1fr"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </>
  );
}
