const API = "/M01081319";


// PROFILE TABS
const tabButtons = document.querySelectorAll('.pill-tab');
const tabPanes = document.querySelectorAll('.pane');

const showTab = (paneId) => {

    tabPanes.forEach((pane) => {
        pane.classList.toggle('hidden', pane.id !== paneId);
    });

    tabButtons.forEach((button) => {
        button.classList.toggle('active', button.dataset.tab === paneId);
    });

};

tabButtons.forEach((button) => {
    button.addEventListener('click', () => showTab(button.dataset.tab));
});


// PAGE ELEMENTS
const editProfileForm = document.getElementById('edit-profile-form');
const editProfileBtn = document.getElementById('edit-profile-btn');
const cameraBtn = document.getElementById('camera-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const saveProfileBtn = document.getElementById('save-profile-btn');
const editMessage = document.getElementById('edit-profile-message');

// The profile that is on screen right now (filled in by displayProfile)
let currentProfile = null;


// FETCH PROFILE INFORMATION

const getMyProfile = async () => {

    const response = await fetch(`${API}/profile`);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message);
    }

    return data;
};


// DISPLAY PROFILE INFORMATION

const displayProfile = (user) => {

    // Remember it, so the edit form can start from these details
    currentProfile = user;

    document.getElementById('profile-name').textContent = user.name;
    document.getElementById('profile-bio').textContent = user.bio || 'No bio yet.';
    document.getElementById('profile-picture').src = user.profilePicture || 'images/default-avatar.png';
    document.getElementById('stat-followers').textContent = user.followers;
    document.getElementById('stat-following').textContent = user.following;
    document.getElementById('stat-pins').textContent = user.pins;

};


// LOAD MY PROFILE

const loadMyProfile = async () => {

    try {

        const user = await getMyProfile();

        displayProfile(user);

        return user;

    } catch (error) {

        console.error('Could not load profile:', error);

        return null;

    }

};


// OPEN EDIT PROFILE (the Edit Profile button and the camera button both use this)

const openEditForm = async () => {

    // Make sure profile information is available
    if (!currentProfile) {
        await loadMyProfile();
    }

    // Stop if profile could not be loaded
    if (!currentProfile) {
        return;
    }

    // Fill the inputs with existing information
    document.getElementById('edit-username').value = currentProfile.name;
    document.getElementById('edit-bio').value = currentProfile.bio;
    editMessage.textContent = '';

    // Show the editing panel
    editProfileForm.classList.remove('hidden');

};

editProfileBtn.addEventListener('click', openEditForm);
cameraBtn.addEventListener('click', openEditForm);


// CLOSE EDIT PROFILE

cancelEditBtn.addEventListener('click', () => {

    editProfileForm.classList.add('hidden');

});


// SAVE PROFILE CHANGES

saveProfileBtn.addEventListener('click', async () => {

    // Text goes to the server as JSON
    const changes = {
        name: document.getElementById('edit-username').value.trim(),
        bio: document.getElementById('edit-bio').value.trim()
    };

    const picture = document.getElementById('edit-picture').files[0];

    saveProfileBtn.disabled = true;

    try {

        // Step 1: upload the picture (if one was chosen) and get its path back
        if (picture) {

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

            changes.profilePicture = uploadData.imagePath;
        }

        // Step 2: save the name, bio and picture path
        const response = await fetch(`${API}/profile`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(changes)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        displayProfile(data);
        document.getElementById('edit-picture').value = '';
        editMessage.textContent = 'Profile updated successfully!';

        // Leave the message on screen for a moment, then close the panel
        setTimeout(() => editProfileForm.classList.add('hidden'), 1200);

    }
    catch (error) {
        editMessage.textContent = error.message;
    }

    saveProfileBtn.disabled = false;

});


// Load profile when the profile button is clicked
document.getElementById('profile-btn').addEventListener('click', loadMyProfile);

// DELETE ACCOUNT
const deleteAccountForm = document.getElementById('delete-account-form');

// Show the "are you sure" box
document.getElementById('delete-account-btn').addEventListener('click', () => {
    deleteAccountForm.classList.remove('hidden');

});

// "No" hides it again
document.getElementById('cancel-delete-btn').addEventListener('click', () => {

    deleteAccountForm.classList.add('hidden');

});

// "Yes, delete" removes the account
document.getElementById('confirm-delete-btn').addEventListener('click', async () => {

    const deleteMessage = document.getElementById('delete-account-message');

    try {

        const response = await fetch(`${API}/profile`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        // The session is gone, so reloading shows the login page again
        location.reload();

    }
    catch (error) {
        deleteMessage.textContent = error.message;
    }

});

