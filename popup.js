document.addEventListener('DOMContentLoaded', () => {
  const exportButton = document.getElementById('exportTabsButton');
  const profileNameSelect = document.getElementById('profileNameSelect');
  const customProfileNameInput = document.getElementById('customProfileNameInput');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const messageBox = document.getElementById('messageBox');

  // Hàm hiển thị/ẩn trường nhập liệu tùy chỉnh
  profileNameSelect.addEventListener('change', () => {
    if (profileNameSelect.value === 'custom') {
      customProfileNameInput.classList.remove('hidden');
      customProfileNameInput.focus(); // Tự động focus vào trường nhập liệu
    } else {
      customProfileNameInput.classList.add('hidden');
    }
  });

  // Hàm hiển thị thông báo
  function showMessage(message, type = 'info') {
    messageBox.textContent = message;
    messageBox.classList.remove('hidden', 'bg-red-100', 'text-red-700', 'bg-green-100', 'text-green-700', 'bg-blue-100', 'text-blue-700');
    if (type === 'error') {
      messageBox.classList.add('bg-red-100', 'text-red-700');
    } else if (type === 'success') {
      messageBox.classList.add('bg-green-100', 'text-green-700');
    } else { // info
      messageBox.classList.add('bg-blue-100', 'text-blue-700');
    }
    // Tự động ẩn thông báo sau 5 giây
    setTimeout(() => {
      messageBox.classList.add('hidden');
    }, 5000);
  }

  // Hàm để thoát các ký tự đặc biệt trong CSV
  function escapeCsvField(field) {
    if (field === null || field === undefined) {
        return '""'; // Trả về chuỗi rỗng được bao quanh bởi dấu ngoặc kép
    }
    let str = String(field);
    // Nếu trường chứa dấu phẩy, dấu ngoặc kép hoặc ký tự xuống dòng, bao quanh nó bằng dấu ngoặc kép
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      // Thay thế tất cả các dấu ngoặc kép bằng hai dấu ngoặc kép
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  exportButton.addEventListener('click', async () => {
    exportButton.disabled = true;
    loadingSpinner.style.display = 'block';
    messageBox.classList.add('hidden'); // Ẩn thông báo cũ

    try {
      let selectedProfileValue = profileNameSelect.value;
      let userProfileName;
      let fileNameBase;

      if (selectedProfileValue === 'custom') {
        userProfileName = customProfileNameInput.value.trim();
        if (!userProfileName) {
          userProfileName = 'Custom Profile'; // Tên mặc định trong CSV nếu người dùng chọn custom nhưng không nhập
          fileNameBase = `TabExport_${new Date().toISOString().slice(0, 10)}`;
        } else {
          fileNameBase = userProfileName;
        }
      } else {
        userProfileName = selectedProfileValue;
        fileNameBase = selectedProfileValue;
      }

      // Loại bỏ các ký tự không hợp lệ cho tên file từ fileNameBase
      fileNameBase = fileNameBase.replace(/[^a-zA-Z0-9-_.]/g, '_');

      // Lấy tất cả các tab đang mở trong profile hiện tại
      const tabs = await chrome.tabs.query({});

      // Cập nhật tiêu đề CSV để bao gồm 'Profile Name'
      // Thêm BOM (\ufeff) vào đầu nội dung CSV để hỗ trợ Excel nhận diện UTF-8
      let csvContent = `\ufeff"Domain","URL","Title","Profile Name"\n`;

      tabs.forEach(tab => {
        let domain = '';
        try {
          // Trích xuất domain từ URL. Xử lý các URL đặc biệt (chrome://, about:)
          if (tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
            domain = new URL(tab.url).hostname;
          } else if (tab.url) {
            domain = tab.url.split('/')[0]; // Đối với chrome://, about:, v.v.
          }
        } catch (e) {
          domain = 'Invalid URL'; // Xử lý trường hợp URL không hợp lệ
        }

        const url = tab.url || 'N/A';
        const title = tab.title || 'N/A';

        // Thêm một hàng vào nội dung CSV, bao gồm tên profile
        csvContent += `${escapeCsvField(domain)},${escapeCsvField(url)},${escapeCsvField(title)},${escapeCsvField(userProfileName)}\n`;
      });

      const fileName = `${fileNameBase}.csv`;

      // Tạo một đối tượng Blob từ chuỗi CSV
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

      // Sử dụng Chrome Downloads API để tải xuống file
      chrome.downloads.download({
        url: URL.createObjectURL(blob),
        filename: fileName,
        saveAs: true // Hỏi người dùng vị trí lưu
      }, (downloadId) => {
        if (chrome.runtime.lastError) {
          showMessage(`Lỗi tải xuống: ${chrome.runtime.lastError.message}`, 'error');
        } else if (downloadId) { // downloadId sẽ là null nếu người dùng hủy
          showMessage(`Đã xuất ${tabs.length} tab vào file "${fileName}" thành công!`, 'success');
        } else {
          showMessage('Tải xuống đã bị hủy bởi người dùng.', 'info');
        }
      });

    } catch (error) {
      console.error("Lỗi khi xuất tab:", error);
      showMessage(`Có lỗi xảy ra: ${error.message}. Vui lòng thử lại.`, 'error');
    } finally {
      exportButton.disabled = false;
      loadingSpinner.style.display = 'none';
    }
  });
});
