const { query } = require("../config/database");

// Retrieve all products
const getAllProducts = async () => {
    const result = await query(
        "SELECT * FROM public.product ORDER BY id"
    );

    return result.rows;
};

// Retrieve a single product
const getProductById = async (id) => {
    const result = await query(
        "SELECT * FROM public.product WHERE id = $1",
        [id]
    );

    return result.rows[0];
};

// Retrieve a product and all its reviews
const getProductWithReviews = async (id) => {
    const product = await getProductById(id);

    if (!product) {
        return {
            product: null,
            reviews: []
        };
    }

    const result = await query(
        "SELECT * FROM public.get_product_reviews($1)",
        [id]
    );

    const ratingSummary = await query(
        `SELECT
            COALESCE(ROUND(AVG(rating), 1), 0) AS average_rating,
            COUNT(*) AS review_count
         FROM public.review
         WHERE product_id = $1`,
        [id]
    );

    return {
        product,
        reviews: result.rows,
        averageRating: ratingSummary.rows[0].averageRating,
        reviewCount: ratingSummary.rows[0].reviewCount
    };
};

module.exports = {
    getAllProducts,
    getProductById,
    getProductWithReviews
};