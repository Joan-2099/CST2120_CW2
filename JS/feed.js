import { openUserProfile } from './follow.js';

const API = "/M01081319";

const feedGrid = document.getElementById('feed-grid');
const feedMessage = document.getElementById('feed-message');
const followBtn = document.getElementById('post-follow-btn');
const followMessage = document.getElementById('post-follow-message');

// The poster of the post on screen, and whether I follow them
let postId = null;
let authorId = null;
let isFollowing = false;


// SHOW ONE VIEW

const showOnlyView = (viewId) => {

    document.querySelectorAll('.view').forEach((view) => {
        view.classList.toggle('hidden', view.id !== viewId);
    });

    document.querySelectorAll('.side-btn[data-view]').forEach((button) => {
        button.classList.toggle('active', button.dataset.view === viewId);
    });

};


// OPEN ONE POST

const openPost = async (id) => {

    try {

        const response = await fetch(`${API}/contents/${id}`);
        const post = await response.json();

        if (!response.ok) {
            throw new Error(post.message);
        }

        postId = post.id;
        authorId = post.author.id;
        isFollowing = post.isFollowing;

        document.getElementById('post-detail-image').src = post.imagePath;
        document.getElementById('post-detail-caption').textContent = post.caption;
        document.getElementById('post-author-picture').src = post.author.profilePicture;
        document.getElementById('post-author-name').textContent = post.author.name;
        followMessage.textContent = '';

        // No Follow button on my own posts
        followBtn.classList.toggle('hidden', post.isMe);
        followBtn.textContent = isFollowing ? 'Unfollow' : 'Follow';

        showOnlyView('post-view');

    } catch (error) {

        feedMessage.textContent = 'Could not open post: ' + error.message;

    }

};


// SHOW THE FEED

const showFeed = (posts, everyone) => {

    feedGrid.innerHTML = '';

    if (posts.length === 0) {
        feedMessage.textContent = 'No pins yet. Upload one or follow someone!';
        return;
    }

    feedMessage.textContent = everyone
        ? 'You are not following anyone yet, so here are pins from everyone. Search for people to follow!'
        : '';

    posts.forEach((post) => {

        const card = document.createElement('div');
        card.className = 'pin-card';

        // Click the picture to open the post
        const image = document.createElement('img');
        image.className = 'pin-img';
        image.src = post.imagePath;
        image.alt = post.caption || 'Pin';
        image.addEventListener('click', () => openPost(post._id));

        const caption = document.createElement('p');
        caption.className = 'pin-caption';
        caption.textContent = post.caption;

        // Little picture and name of the poster
        const author = document.createElement('div');
        author.className = 'feed-author';

        const avatar = document.createElement('img');
        avatar.src = post.author.profilePicture;
        avatar.alt = post.author.name;

        const name = document.createElement('span');
        name.textContent = post.author.name;

        author.append(avatar, name);
                card.append(image, caption, author);

        // Follow button, revealed when hovering over the card (not on my own posts)
        if (!post.author.isMe) {

            const follow = document.createElement('button');
            follow.type = 'button';
            follow.className = 'follow-pill card-follow';
            follow.dataset.author = post.author.id;
            follow.dataset.following = post.author.isFollowing;
            follow.textContent = post.author.isFollowing ? 'Unfollow' : 'Follow';

            follow.addEventListener('click', async () => {

                const method = follow.dataset.following === 'true' ? 'DELETE' : 'POST';

                try {

                    const response = await fetch(`${API}/follow`, {
                        method: method,
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: post.author.id })
                    });

                    const data = await response.json();

                    if (!response.ok) {
                        throw new Error(data.message);
                    }

                    // Update every card from the same person
                    const nowFollowing = method === 'POST';

                    document.querySelectorAll(`.card-follow[data-author="${post.author.id}"]`).forEach((button) => {
                        button.dataset.following = nowFollowing;
                        button.textContent = nowFollowing ? 'Unfollow' : 'Follow';
                    });

                } catch (error) {

                    feedMessage.textContent = error.message;

                }

            });

            card.append(follow);
        }
        feedGrid.append(card);

    });

};


// LOAD THE FEED

export const loadFeed = async () => {

    try {

        const response = await fetch(`${API}/feed`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        showFeed(data.posts, data.everyone);

    } catch (error) {

        feedMessage.textContent = 'Could not load the feed: ' + error.message;

    }

};


// FOLLOW / UNFOLLOW THE POSTER

followBtn.addEventListener('click', async () => {

    const method = isFollowing ? 'DELETE' : 'POST';

    try {

        const response = await fetch(`${API}/follow`, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: authorId })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        await openPost(postId);
        followMessage.textContent = data.message;

    } catch (error) {

        followMessage.textContent = error.message;

    }

});


// Click the poster's name to see their profile
document.getElementById('post-author-name').addEventListener('click', () => {
    openUserProfile(authorId);
});

// Back to the feed
document.getElementById('post-back-btn').addEventListener('click', () => {
    showOnlyView('feed-view');
    loadFeed();
});

// The Home button reloads the feed
document.querySelector('[data-view="feed-view"]').addEventListener('click', loadFeed);