const currentMemberId = Number(
    localStorage.getItem("memberId")
);

// Escape user-generated text
function safeText(value) {
    const element = document.createElement("div");
    element.textContent = String(value ?? "");
    return element.innerHTML;
}

// Authenticated API request
async function detailRequest(url, method = "GET", body) {
    const options = {
        method,
        headers: {
            "Content-Type": "application/json",
            Authorization:
                "Bearer " + localStorage.getItem("token")
        }
    };

    if (body !== undefined) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error("Please log in again.");
    }

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Request failed.");
    }

    return data;
}

// Display success or error messages
function detailMessage(message, type = "error") {
    const element = document.getElementById("message");

    element.textContent = message;
    element.className = "message " + type;
}

// Format date and time
function detailDate(value) {
    const date = new Date(value);

    if (!value || Number.isNaN(date.getTime())) {
        return "N/A";
    }

    return date.toLocaleString("en-SG");
}

// Display rating stars
function detailStars(rating) {
    const value = Math.max(
        0,
        Math.min(5, Math.round(Number(rating) || 0))
    );

    return "★".repeat(value) + "☆".repeat(5 - value);
}

// Load the selected product
async function loadProductDetail(productId) {
    try {
        document.querySelector(".filter-bar").style.display =
            "none";

        document.getElementById("productCount").textContent =
            "Product details";

        const data = await detailRequest(
            `/api/product/retrieve/${productId}`
        );

        const product = data.product;
        const reviews = data.reviews;
        const grid = document.getElementById("productGrid");

        document.querySelector(".page-header h1").textContent =
            product.name;

        document.querySelector(".page-header p").textContent =
            "Product information and customer reviews";

        grid.className = "detail-container";

        grid.innerHTML = `
            <a class="detail-back"
               href="/product/retrieve/">
                ← Back to Products
            </a>

            <section class="detail-product">
                <div class="detail-image">🍶</div>

                <div class="detail-info">
                    <h2>${safeText(product.name)}</h2>

                    <p>${safeText(product.description)}</p>

                    <p>
                        Category:
                        ${safeText(product.productType)}
                    </p>

                    <p>
                        Made in:
                        ${safeText(product.country)}
                    </p>

                    <h2 class="detail-price">
                        S$${Number(product.unitPrice).toFixed(2)}
                    </h2>

                    <p class="detail-stars">
                        ${detailStars(data.averageRating)}
                    </p>

                    <p>
                        ${Number(data.averageRating).toFixed(1)}
                        / 5 · ${Number(data.reviewCount)} review(s)
                    </p>

                    <button class="detail-btn"
                            id="writeReviewBtn">
                        Write a Review
                    </button>
                </div>
            </section>

            <h2 class="detail-heading">
                Customer Reviews
            </h2>

            <section id="productReviews"></section>
        `;

        document.getElementById("writeReviewBtn")
            .addEventListener("click", () => {
                goToReview(
                    product.id,
                    encodeURIComponent(product.name)
                );
            });

        renderProductReviews(reviews);

        // Load comments under every review
        await Promise.all(
            reviews.map(review =>
                loadComments(review.id, review.memberId)
            )
        );

    } catch (err) {
        detailMessage(err.message);
    }
}

// Render all reviews for the product
function renderProductReviews(reviews) {
    const container =
        document.getElementById("productReviews");

    if (reviews.length === 0) {
        container.innerHTML = `
            <div class="detail-review">
                <h3>No reviews yet</h3>
                <p>Be the first to review this product.</p>
            </div>
        `;

        return;
    }

    container.innerHTML = reviews.map(review => {
        const reviewId = Number(review.id);
        const authorId = Number(review.memberId);

        const isOwner =
            authorId === currentMemberId;

        return `
            <article class="detail-review">

                <div class="review-header">
                    <div>
                        <h3>${safeText(review.username)}</h3>

                        <span class="detail-verified">
                            ✓ Verified Purchase
                        </span>
                    </div>

                    <span class="detail-stars">
                        ${detailStars(review.rating)}
                    </span>
                </div>

                <p class="detail-review-text">
                    ${safeText(review.reviewText)}
                </p>

                <p class="detail-time">
                    Updated:
                    ${safeText(detailDate(review.updatedAt))}
                </p>

                <div class="comment-section">
                    <h4 id="commentCount-${reviewId}">
                        Comments (${Number(review.commentCount)})
                    </h4>

                    <div id="comments-${reviewId}">
                        Loading comments...
                    </div>

                    ${
                        isOwner
                        ? `<p class="detail-time">
                            You may reply to other members,
                            but cannot comment directly
                            on your own review.
                           </p>`
                        : `<div class="comment-form">
                            <textarea
                                id="commentText-${reviewId}"
                                maxlength="500"
                                placeholder="Write a comment..."
                            ></textarea>

                            <button class="detail-btn"
                                onclick="postComment(
                                    ${reviewId},
                                    ${authorId}
                                )">
                                Post Comment
                            </button>
                           </div>`
                    }
                </div>
            </article>
        `;
    }).join("");
}

// Retrieve comments belonging to a review
async function loadComments(reviewId, authorId) {
    const container =
        document.getElementById(`comments-${reviewId}`);

    try {
        const data = await detailRequest(
            `/api/comment/retrieve/${reviewId}`
        );

        const comments = data.comments;

        const activeCount = comments.filter(
            comment => !comment.isDeleted
        ).length;

        document.getElementById(
            `commentCount-${reviewId}`
        ).textContent = `Comments (${activeCount})`;

        container.innerHTML = "";

        if (comments.length === 0) {
            container.textContent = "No comments yet.";
            return;
        }

        // Build a hierarchy using parent comment IDs
        const children = new Map();

        comments.forEach(comment => {
            const parentId =
                comment.parentCommentId === null
                    ? null
                    : Number(comment.parentCommentId);

            if (!children.has(parentId)) {
                children.set(parentId, []);
            }

            children.get(parentId).push(comment);
        });

        const topLevel = children.get(null) || [];

        topLevel.forEach(comment => {
            container.appendChild(
                renderComment(
                    comment,
                    children,
                    Number(reviewId),
                    Number(authorId),
                    0
                )
            );
        });

    } catch (err) {
        container.textContent = err.message;
    }
}

// Recursively display comments and replies
function renderComment(
    comment,
    children,
    reviewId,
    authorId,
    depth
) {
    const commentId = Number(comment.id);
    const memberId = Number(comment.memberId);

    const node = document.createElement("div");
    node.className = "detail-comment";

    if (depth > 0) {
        node.classList.add("nested-comment");
    }

    const isOwner =
        memberId === currentMemberId;

    const canReply =
        !comment.isDeleted &&
        !(
            currentMemberId === authorId &&
            memberId === currentMemberId
        );

    if (comment.isDeleted) {
        node.innerHTML = `
            <p class="deleted-comment">
                [Comment deleted]
            </p>
        `;
    } else {
        node.innerHTML = `
            <div class="comment-author">

                <strong>
                    ${safeText(comment.username)}
                </strong>

                ${
                    comment.isReviewAuthor
                    ? '<span class="author-label">Author</span>'
                    : ""
                }

            </div>

            <p class="comment-content">
                ${safeText(comment.commentText)}
            </p>

            <p class="detail-time">
                ${safeText(detailDate(comment.createdAt))}
            </p>

            <div class="comment-actions">

                ${
                    canReply
                    ? `<button class="text-btn"
                        onclick="toggleReply(${commentId})">
                            Reply
                       </button>`
                    : ""
                }

                ${
                    isOwner
                    ? `<button class="text-btn danger-text"
                        onclick="removeComment(
                            ${commentId},
                            ${reviewId},
                            ${authorId}
                        )">
                            Delete
                       </button>`
                    : ""
                }

            </div>

            ${
                canReply
                ? `<div class="reply-form"
                        id="replyForm-${commentId}"
                        hidden>

                    <textarea
                        id="replyText-${commentId}"
                        maxlength="500"
                        placeholder="Write a reply..."
                    ></textarea>

                    <button class="detail-btn"
                        onclick="postComment(
                            ${reviewId},
                            ${authorId},
                            ${commentId}
                        )">
                        Post Reply
                    </button>

                    <button class="text-btn"
                        onclick="toggleReply(${commentId})">
                        Cancel
                    </button>
                   </div>`
                : ""
            }
        `;
    }

    // Retrieve direct replies to this comment
    const replies = children.get(commentId) || [];

    if (replies.length > 0) {
        const replyContainer =
            document.createElement("div");

        const toggleButton =
            document.createElement("button");

        toggleButton.className = "text-btn";

        toggleButton.textContent =
            `Hide ${replies.length} ${replies.length === 1
                ? "reply"
                : "replies"}`;

        toggleButton.addEventListener("click", () => {
            replyContainer.hidden = !replyContainer.hidden;

            toggleButton.textContent =
                `${replyContainer.hidden ? "Show" : "Hide"} ` +
                `${replies.length} ${replies.length === 1
                    ? "reply"
                    : "replies"}`;
        });

        node.appendChild(toggleButton);

        replies.forEach(reply => {
            replyContainer.appendChild(
                renderComment(
                    reply,
                    children,
                    reviewId,
                    authorId,
                    depth + 1
                )
            );
        });

        node.appendChild(replyContainer);
    }

    return node;
}

// Show or hide the reply form
function toggleReply(commentId) {
    const form =
        document.getElementById(`replyForm-${commentId}`);

    if (form) {
        form.hidden = !form.hidden;
    }
}

// Submit a top-level comment or reply
async function postComment(
    reviewId,
    authorId,
    parentCommentId = null
) {
    const inputId = parentCommentId === null
        ? `commentText-${reviewId}`
        : `replyText-${parentCommentId}`;

    const input = document.getElementById(inputId);

    if (!input || input.disabled) return;

    const commentText = input.value;
    const form = input.parentElement;
    const buttons = form.querySelectorAll("button");

    input.disabled = true;
    buttons.forEach(button => button.disabled = true);

    try {
        const data = await detailRequest(
            "/api/comment/create",
            "POST",
            {
                reviewId,
                commentText,
                parentCommentId
            }
        );

        input.value = "";

        detailMessage(data.message, "success");

        await loadComments(reviewId, authorId);

    } catch (err) {
        detailMessage(err.message);

    } finally {
        input.disabled = false;
        buttons.forEach(button => button.disabled = false);
    }
}

// Delete a comment
async function removeComment(
    commentId,
    reviewId,
    authorId
) {
    if (!confirm("Are you sure you want to delete this comment?")) {
        return;
    }

    try {
        const data = await detailRequest(
            "/api/comment/delete",
            "DELETE",
            { commentId }
        );

        detailMessage(data.message, "success");

        await loadComments(reviewId, authorId);

    } catch (err) {
        detailMessage(err.message);
    }
}