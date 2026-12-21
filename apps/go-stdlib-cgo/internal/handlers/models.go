package handlers

type Product struct {
	ID          int64  `json:"id"`
	CategoryID  int64  `json:"category_id"`
	SKU         string `json:"sku"`
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
	Stock       int64  `json:"stock"`
	Status      string `json:"status"`
	CreatedAt   string `json:"created_at"`
}

type ProductInput struct {
	CategoryID  int64  `json:"category_id"`
	SKU         string `json:"sku"`
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
	Stock       int64  `json:"stock"`
	Status      string `json:"status"`
}

type ProductUpdateInput struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
	Stock       int64  `json:"stock"`
	Status      string `json:"status"`
}

type Order struct {
	ID         int64  `json:"id"`
	UserID     int64  `json:"user_id"`
	ProductID  int64  `json:"product_id"`
	Quantity   int64  `json:"quantity"`
	TotalCents int64  `json:"total_cents"`
	Status     string `json:"status"`
	Notes      string `json:"notes"`
	CreatedAt  string `json:"created_at"`
}

type OrderInput struct {
	UserID    int64  `json:"user_id"`
	ProductID int64  `json:"product_id"`
	Quantity  int64  `json:"quantity"`
	Notes     string `json:"notes"`
}

type OrderWithIOInput struct {
	UserID    int64 `json:"user_id"`
	ProductID int64 `json:"product_id"`
	Quantity  int64 `json:"quantity"`
	DelayMs   *int  `json:"delay_ms"`
}

type ReportOrder struct {
	OrderID           int64  `json:"order_id"`
	Quantity          int64  `json:"quantity"`
	TotalCents        int64  `json:"total_cents"`
	Status            string `json:"status"`
	OrderCreatedAt    string `json:"order_created_at"`
	UserID            int64  `json:"user_id"`
	UserName          string `json:"user_name"`
	UserRegion        string `json:"user_region"`
	ProductID         int64  `json:"product_id"`
	ProductSKU        string `json:"product_sku"`
	ProductName       string `json:"product_name"`
	ProductPriceCents int64  `json:"product_price_cents"`
	CategoryID        int64  `json:"category_id"`
	CategorySlug      string `json:"category_slug"`
	CategoryName      string `json:"category_name"`
}

type AnalyticsCategory struct {
	CategoryID        int64  `json:"category_id"`
	CategorySlug      string `json:"category_slug"`
	CategoryName      string `json:"category_name"`
	OrderCount        int64  `json:"order_count"`
	TotalUnits        int64  `json:"total_units"`
	TotalRevenueCents int64  `json:"total_revenue_cents"`
	AvgOrderCents     int64  `json:"avg_order_cents"`
	UniqueBuyers      int64  `json:"unique_buyers"`
}

type TopProduct struct {
	ProductID         int64   `json:"product_id"`
	ProductSKU        string  `json:"product_sku"`
	ProductName       string  `json:"product_name"`
	CategoryID        int64   `json:"category_id"`
	CategorySlug      string  `json:"category_slug"`
	OrderCount        int64   `json:"order_count"`
	TotalUnits        int64   `json:"total_units"`
	TotalRevenueCents int64   `json:"total_revenue_cents"`
	CategoryRank      int64   `json:"category_rank"`
	CategorySharePct  float64 `json:"category_share_pct"`
}

type UploadResult struct {
	ID          int64  `json:"id"`
	Filename    string `json:"filename"`
	ContentType string `json:"content_type"`
	SizeBytes   int64  `json:"size_bytes"`
	SHA256      string `json:"sha256"`
}
