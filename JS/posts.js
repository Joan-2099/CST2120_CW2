const API = "/M01081319";

const postBtn = document.getElementById('post-btn');
const postMessage = document.getElementById('post-message');
const pinsGrid = document.getElementById('pins-grid');
const pinsNote = document.getElementById('pins-note');


// SHOW MY POSTS ON THE PROFILE

export const showPosts = (posts) => {

    pinsGrid.innerHTML = '';//empties grid so posts don't pile up on repeat
    pinsNote.classList.toggle('hidden', posts.length > 0);
    document.getElementById('stat-pins').textContent = posts.length;

    posts.forEach((post) => {

        const card = document.createElement('div');
        card.className = 'pin-card';

        const image = document.createElement('img');
        image.className = 'pin-img';
        image.src = post.imagePath;
        image.alt = post.caption || 'Pin';

        const caption = document.createElement('p');
        caption.className = 'pin-caption';
        caption.textContent = post.caption;

        card.append(image, caption);
        pinsGrid.append(card);
    });

};


// LOAD MY POSTS

const loadMyPosts = async () => {

    try {

        const response = await fetch(`${API}/contents`);//ask for post
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        showPosts(data.contents);

    } catch (error) {

        console.error('Could not load posts:', error);//catch server error and display it

    }

};


// SHARE A NEW POST

postBtn.addEventListener('click', async () => {

    const picture = document.getElementById('post-picture').files[0];
    const caption = document.getElementById('post-caption').value.trim();

    if (!picture) {
        postMessage.textContent = 'Please choose a picture.';
        return;
    }

    postBtn.disabled = true;

    try {

        // upload the picture and get its path back
        const formData = new FormData();
        formData.append('image', picture);

        const uploadResponse = await fetch(`${API}/upload`, {
            method: 'POST',
            body: formData
        });

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
            throw new Error(uploadData.message);
        }

        // save the post as JSON
        const response = await fetch(`${API}/contents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imagePath: uploadData.imagePath, caption: caption })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        postMessage.textContent = data.message;
        document.getElementById('post-picture').value = '';
        document.getElementById('post-caption').value = '';

        loadMyPosts();

    }
    catch (error) {
        postMessage.textContent = error.message;
    }
    postBtn.disabled = false;

});


// Load my posts when the profile button is clicked
document.getElementById('profile-btn').addEventListener('click', loadMyPosts);