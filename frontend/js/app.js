const initFileInputs = () => {
  document.querySelectorAll('.file-upload-input').forEach((input) => {
    const wrapper = input.closest('.file-upload');
    const nameSpan = wrapper?.querySelector('.file-upload-name');
    const updateName = () => {
      if (!nameSpan) return;
      nameSpan.textContent = input.files.length ? input.files[0].name : 'No file chosen';
    };
    input.addEventListener('change', updateName);
    updateName();
  });
};

const initCommon = () => {
  document.querySelectorAll('.logout-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      handleLogout();
    });
  });
};


document.addEventListener("DOMContentLoaded", async () => {
  initCommon();
  initFileInputs();
  const pages = {
    login: window.initLoginPage,
    register: window.initRegisterPage,
    dashboard: window.initSearchPage,
    account: window.initAccountPage,
    "list-item": window.initListItemPage,
    "my-listings": window.initMyListingsPage,
  };
  try {
    await pages[document.body.dataset.page]?.();
  } catch (error) {
    showToast(error.message, "error");
  }
});
