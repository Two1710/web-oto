# VoltGo

Trang giới thiệu responsive tra cứu điểm sạc xe điện, phù hợp để chủ xe VinFast tham khảo. Dự án dùng HTML, CSS và JavaScript thuần; bản đồ Leaflet, nền bản đồ OpenStreetMap và dữ liệu Overpass được tải khi có kết nối Internet.

## Tính năng

- Tìm kiếm, lọc theo 7 thành phố, điểm có nhãn VinFast hoặc danh sách yêu thích; hiển thị danh sách từng phần để tải trang nhẹ hơn.
- Tải dữ liệu `amenity=charging_station` từ OpenStreetMap quanh các khu vực được chọn.
- Lưu điểm yêu thích trên trình duyệt và lọc danh sách đã lưu.
- Định vị thiết bị để đưa bản đồ đến vị trí hiện tại.
- Ước tính thời gian sạc theo dung lượng pin, mức pin và công suất trạm.
- Giao diện thích ứng với màn hình điện thoại.

Ứng dụng truy vấn Overpass API của OpenStreetMap và lưu bộ dữ liệu trong trình duyệt tối đa 6 giờ để hạn chế truy vấn lặp. Khu vực tìm kiếm gồm Hà Nội, Hải Phòng, Huế, Đà Nẵng, Nha Trang, TP. Hồ Chí Minh và Cần Thơ.

## Chạy thử

Mở dự án qua máy chủ HTTP, chẳng hạn dùng tiện ích **Live Server** trong VS Code. Không mở trực tiếp bằng `file://`: dịch vụ truy vấn OpenStreetMap cần trang web gửi thông tin nguồn giới thiệu (referrer).

## Đưa lên GitHub Pages

1. Tạo repository trên GitHub và tải các tệp của dự án lên nhánh `main`.
2. Mở **Settings → Pages**.
3. Trong **Build and deployment**, chọn **Deploy from a branch**, nhánh `main` và thư mục `/(root)`, sau đó nhấn **Save**.
4. Chờ GitHub Pages xuất bản trang và mở địa chỉ được hiển thị trong phần Pages.

> Dữ liệu điểm sạc do cộng đồng OpenStreetMap đóng góp, có thể chưa đầy đủ hoặc mới nhất và không đảm bảo điểm sạc thuộc VinFast hay tương thích với mọi xe. Hãy kiểm tra chuẩn sạc và tình trạng hoạt động trước khi khởi hành. Bản đồ yêu cầu Internet; khi đưa vào sử dụng có lưu lượng lớn, hãy chọn nhà cung cấp bản đồ/dịch vụ dữ liệu phù hợp và tuân thủ chính sách sử dụng của họ.
