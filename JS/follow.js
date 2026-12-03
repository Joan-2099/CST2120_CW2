import { showPosts } from './posts.js';

const API = "/M01081319";

const followBtn = document.getElementById('profile-follow-btn');
const followMessage = document.getElementById('follow-message');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const searchMessage = document.getElementById('search-message');

// The user whose profile is on screen, and whether I follow them
let viewedUserId = null;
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


// BUTTONS: my own profile or someone else's

const showOwnControls = () => {

    document.getElementById('edit-profile-btn').classList.remove('hidden');
    document.getElementById('delete-account-btn').classList.remove('hidden');
    document.getElementById('camera-btn').classList.remove('hidden');
    followBtn.classList.add('hidden');
    followMessage.textContent = '';

};

const showOtherControls = () => {

    document.getElementById('edit-profile-btn').classList.add('hidden');
    document.getElementById('delete-account-btn').classList.add('hidden');
    document.getElementById('camera-btn').classList.add('hidden');
    document.getElementById('edit-profile-form').classList.add('hidden');
    document.getElementById('delete-account-form').classList.add('hidden');
    followBtn.classList.remove('hidden');

};

// Clicking the profile icon shows my own profile with my own buttons
document.getElementById('profile-btn').addEventListener('click', showOwnControls);


// OPEN SOMEONE'S PROFILE

export const openUserProfile = async (userId) => {

    try {

        const response = await fetch(`${API}/users/${userId}`);
        const user = await response.json();

        if (!response.ok) {
            throw new Error(user.message);
        }

        viewedUserId = user.id;
        isFollowing = user.isFollowing;

        document.getElementById('profile-name').textContent = user.name;
        document.getElementById('profile-bio').textContent = user.bio || 'No bio yet.';
        document.getElementById('profile-picture').src = user.profilePicture;
        document.getElementById('stat-followers').textContent = user.followers;
        document.getElementById('stat-following').textContent = user.following;

        if (user.isMe) {
            showOwnControls();
        } else {
            showOtherControls();
            followBtn.textContent = isFollowing ? 'Unfollow' : 'Follow';
        }

        // Their posts (this also sets the Pins number)
        const postsResponse = await fetch(`${API}/contents?userId=${user.id}`);
        const postsData = await postsResponse.json();
        showPosts(postsData.contents);

        showOnlyView('profile-view');

    } catch (error) {

        console.error('Could not open profile:', error);

    }

};


// FOLLOW / UNFOLLOW

followBtn.addEventListener('click', async () => {

    const method = isFollowing ? 'DELETE' : 'POST';

    try {

        const response = await fetch(`${API}/follow`, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: viewedUserId })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        // Reload the profile so the button and the counts update
        await openUserProfile(viewedUserId);
        followMessage.textContent = data.message;

    } catch (error) {

        followMessage.textContent = error.message;

    }

});


// SEARCH FOR PEOPLE 

const showSearchResults = (people) => {

    searchResults.innerHTML = '';

    if (people.length === 0) {
        searchMessage.textContent = 'No users found.';
        return;
    }

    searchMessage.textContent = '';

    people.forEach((person) => {

        const card = document.createElement('div');
        card.className = 'person-card';

        // Picture and name (click to open the profile)
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'person-head';

        const avatar = document.createElement('img');
        avatar.className = 'person-avatar';
        avatar.src = person.profilePicture || 'images/default-avatar.png';
        avatar.alt = person.name;

        const name = document.createElement('span');
        name.textContent = person.name;

        head.append(avatar, name);
        head.addEventListener('click', () => openUserProfile(person._id));

        // Their latest posts
        const postsRow = document.createElement('div');
        postsRow.className = 'person-posts';

        person.posts.forEach((post) => {
            const image = document.createElement('img');
            image.src = post.imagePath;
            image.alt = post.caption || 'Pin';
            postsRow.append(image);
        });

        card.append(head, postsRow);
        searchResults.append(card);

    });

};

// SHOW PINS THAT MATCH THE SEARCH

const showContentResults = (posts) => {

    const contentResults = document.getElementById('content-results');
    contentResults.innerHTML = '';

    posts.forEach((post) => {

        const card = document.createElement('div');
        card.className = 'pin-card';

        const image = document.createElement('img');
        image.className = 'pin-img';
        image.src = post.imagePath;
        image.alt = post.caption || 'Pin';

        const caption = document.createElement('p');
        caption.className = 'pin-caption';
        caption.textContent = post.caption + ' (by ' + post.author.name + ')';

        card.append(image, caption);
        contentResults.append(card);

    });

};


// EXPLORE: pins from everyone except me
const loadExplore = async () => {

    searchResults.innerHTML = '';
    searchMessage.textContent = 'Pins from other people. Type a name or a word in the search box to search.';

    try {

        const response = await fetch(`${API}/contents?explore=true`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        showContentResults(data.contents);

    } catch (error) {

        searchMessage.textContent = error.message;

    }

};

// Clicking the Explore button in the sidebar loads the pins
document.querySelector('[data-view="search-view"]').addEventListener('click', loadExplore);
searchInput.addEventListener('keydown', async (event) => {

    if (event.key !== 'Enter') {
        return;
    }

    const query = searchInput.value.trim();

    if (query === '') {
        return;
    }

    showOnlyView('search-view');

    try {

        const response = await fetch(`${API}/users?q=${encodeURIComponent(query)}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        showSearchResults(data.users);
        // Also search the pins' captions
        const contentsResponse = await fetch(`${API}/contents?q=${encodeURIComponent(query)}`);
        const contentsData = await contentsResponse.json();
        showContentResults(contentsData.contents);

    } catch (error) {

        searchMessage.textContent = error.message;

    }

});