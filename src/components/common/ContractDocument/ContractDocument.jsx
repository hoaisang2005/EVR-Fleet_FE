import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { SignatureDisplay } from '@components/common/SignaturePad/SignaturePad';
import { formatIsoToDisplay } from '@utils/dateTime';
import { resolveMediaUrl } from '@utils/mediaUrl';
import './ContractDocument.css';

const STATUS_LABELS = {
  PENDING: 'Chờ nhận xe',
  ACTIVE: 'Đang thuê',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  DENIED: 'Từ chối',
  VIOLATED: 'Vi phạm',
};

const formatDateTimeVi = (value) => {
  if (!value) return 'Chưa chọn';
  if (typeof value === 'string') {
    const formatted = formatIsoToDisplay(value, true);
    if (formatted) return formatted;
  }
  const d = new Date(value);
  if (Number.isNaN(d.valueOf())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatDateOnlyVi = (value) => {
  if (!value) return 'Chưa cập nhật';
  if (typeof value === 'string') {
    const formatted = formatIsoToDisplay(value, false);
    if (formatted) return formatted;
  }
  const d = new Date(value);
  if (Number.isNaN(d.valueOf())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const formatVnd = (amount) => `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;

const calcDurationSummary = (startTime, endTime) => {
  if (!startTime || !endTime) return { days: 0, text: 'Chưa xác định' };
  const s = new Date(startTime);
  const e = new Date(endTime);
  if (Number.isNaN(s.valueOf()) || Number.isNaN(e.valueOf()) || e <= s) {
    return { days: 0, text: 'Chưa hợp lệ' };
  }
  const diffMs = e.getTime() - s.getTime();
  const billingDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const exactDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const remHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const remMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const parts = [];
  if (exactDays > 0) parts.push(`${exactDays} ngày`);
  if (remHours > 0) parts.push(`${remHours} giờ`);
  if (remMins > 0 && exactDays === 0) parts.push(`${remMins} phút`);
  return {
    days: billingDays,
    text: `${billingDays} ngày tính cước (${parts.join(' ') || 'dưới 1 giờ'})`,
  };
};

const DEPOSIT_STATUS_LABELS = {
  HELD: 'Đang giữ cọc',
  REFUNDED: 'Đã hoàn cọc',
  FORFEITED: 'Đã khấu trừ',
  SUCCESS: 'Đã thanh toán',
  PENDING: 'Chờ thanh toán',
};

const ContractSheetBody = ({
  contractId,
  isDraft,
  status,
  createdAt,
  signedAt,
  station,
  vehicle,
  user,
  staff,
  startTime,
  endTime,
  actualReturnTime,
  dailyRate,
  totalPrice,
  depositAmount,
  depositPayment,
  renterSignature,
  staffSignature,
  contractImage,
}) => {
  const durationInfo = calcDurationSummary(startTime, endTime);
  const resolvedDailyRate =
    Number(dailyRate) ||
    Number(vehicle?.model?.basePrice) ||
    (totalPrice && durationInfo.days > 0 ? Math.round(Number(totalPrice) / durationInfo.days) : 0);
  const resolvedTotal =
    totalPrice !== undefined && totalPrice !== null
      ? Number(totalPrice)
      : resolvedDailyRate * durationInfo.days;
  const resolvedDeposit =
    depositPayment?.amount != null
      ? Number(depositPayment.amount)
      : depositAmount != null
        ? Number(depositAmount)
        : resolvedTotal > 0
          ? Math.min(resolvedTotal, Math.max(200000, Math.min(2000000, Math.round((resolvedTotal * 0.3) / 1000) * 1000)))
          : 0;
  const depositStatusText = depositPayment?.status
    ? DEPOSIT_STATUS_LABELS[depositPayment.status] || depositPayment.status
    : isDraft
      ? 'Thanh toán để đặt lịch hẹn'
      : '';
  const resolvedContractPhotoUrl = resolveMediaUrl(contractImage);
  const resolvedIdCardPhotoUrl = resolveMediaUrl(user?.personalIdImage);
  const resolvedLicensePhotoUrl = resolveMediaUrl(user?.licenseImage);
  const hasAttachments = Boolean(resolvedContractPhotoUrl || resolvedIdCardPhotoUrl || resolvedLicensePhotoUrl);

  const contractCode = contractId
    ? `EVR-HD-${String(contractId).padStart(5, '0')}`
    : 'BẢN NHÁP (CHƯA KHỞI TẠO)';

  const todayDisplay = formatDateOnlyVi(createdAt || new Date());

  return (
    <article className="evr-contract-sheet">
      <header className="evr-contract-sheet__head">
        <p className="evr-contract-sheet__motto-top">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
        <p className="evr-contract-sheet__motto-sub">Độc lập – Tự do – Hạnh phúc</p>
        <div className="evr-contract-sheet__divider-short" />
        <h2 className="evr-contract-sheet__title">HỢP ĐỒNG THUÊ XE Ô TÔ ĐIỆN ĐIỆN TỬ</h2>
        <div className="evr-contract-sheet__meta-row">
          <span>
            Số hợp đồng: <strong>{contractCode}</strong>
          </span>
          <span>
            Ngày lập: <strong>{todayDisplay}</strong>
          </span>
          {!isDraft && status && (
            <span className="evr-contract-sheet__status-chip">
              {STATUS_LABELS[status] || status}
            </span>
          )}
        </div>
      </header>

      <section className="evr-contract-sheet__parties">
        <div className="evr-contract-sheet__party">
          <h3>BÊN CHO THUÊ (BÊN A)</h3>
          <ul>
            <li>
              <span>Đơn vị:</span> <strong>Hệ thống Cho thuê Xe điện EVR Fleet</strong>
            </li>
            <li>
              <span>Chi nhánh:</span> <strong>{station?.name || 'Chưa chọn trạm'}</strong>
            </li>
            <li>
              <span>Địa chỉ:</span> <span>{station?.address || 'Chưa chọn trạm'}</span>
            </li>
            <li>
              <span>Hotline:</span> <span>{station?.contactNumber || '1900 6868'}</span>
            </li>
            <li>
              <span>Đại diện bàn giao:</span> <span>{staff?.name || 'Nhân viên trực trạm EVR Fleet'}</span>
            </li>
          </ul>
        </div>

        <div className="evr-contract-sheet__party">
          <h3>BÊN THUÊ XE (BÊN B)</h3>
          <ul>
            <li>
              <span>Họ và tên:</span> <strong>{user?.name || 'Chưa cập nhật'}</strong>
            </li>
            <li>
              <span>Số điện thoại:</span> <span>{user?.phone || 'Chưa cập nhật'}</span>
            </li>
            <li>
              <span>Email:</span> <span>{user?.email || 'Chưa cập nhật'}</span>
            </li>
            <li>
              <span>Ngày sinh:</span> <span>{formatDateOnlyVi(user?.dateOfBirth)}</span>
            </li>
            <li>
              <span>Địa chỉ:</span> <span>{user?.address || 'Chưa cập nhật'}</span>
            </li>
            <li>
              <span>CCCD / CMND:</span>{' '}
              <strong>{resolvedIdCardPhotoUrl ? 'Đã tải lên hồ sơ (đối chiếu bản gốc tại trạm)' : 'Xuất trình & đối chiếu tại trạm'}</strong>
            </li>
            <li>
              <span>Bằng lái xe (GPLX):</span>{' '}
              <strong>{resolvedLicensePhotoUrl ? 'Đã tải lên hồ sơ (đối chiếu bản gốc tại trạm)' : 'Xuất trình & đối chiếu tại trạm'}</strong>
            </li>
          </ul>
        </div>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 1. ĐỐI TƯỢNG HỢP ĐỒNG (THÔNG TIN PHƯƠNG TIỆN)</h4>
        <div className="evr-contract-sheet__spec-grid">
          <div>
            <span>Mẫu xe:</span>{' '}
            <strong>
              {vehicle?.model?.brand ? `${vehicle.model.brand} ` : ''}
              {vehicle?.model?.modelName || vehicle?.model?.name || 'Chưa chọn xe'}
            </strong>
          </div>
          <div>
            <span>Biển kiểm soát:</span> <strong>{vehicle?.plateNumber || 'Chưa chọn xe'}</strong>
          </div>
          <div>
            <span>Mức pin hiện tại:</span>{' '}
            <strong>{vehicle?.batteryLevel != null ? `${vehicle.batteryLevel}%` : '—'}</strong>
          </div>
          <div>
            <span>Trạm nhận / trả xe:</span> <strong>{station?.name || 'Chưa chọn trạm'}</strong>
          </div>
        </div>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 2. THỜI HẠN THUÊ VÀ GIAO NHẬN XE</h4>
        <ul>
          <li>
            Thời gian nhận xe dự kiến: <strong>{formatDateTimeVi(startTime)}</strong>
          </li>
          <li>
            Thời gian trả xe dự kiến: <strong>{formatDateTimeVi(endTime)}</strong>
          </li>
          {actualReturnTime && (
            <li>
              Thời gian trả xe thực tế: <strong>{formatDateTimeVi(actualReturnTime)}</strong>
            </li>
          )}
          <li>
            Tổng thời lượng thuê: <strong>{durationInfo.text}</strong> (hệ thống tự động giữ 30 phút đệm bàn giao và sạc pin giữa các hợp đồng).
          </li>
        </ul>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 3. GIÁ THUÊ, TIỀN CỌC VÀ CHÍNH SÁCH HOÀN / KHẤU TRỪ CỌC</h4>
        <div className="evr-contract-sheet__pricing-box">
          <div className="evr-contract-sheet__pricing-row">
            <span>Đơn giá thuê theo ngày</span>
            <strong>{resolvedDailyRate > 0 ? `${formatVnd(resolvedDailyRate)} / ngày` : '—'}</strong>
          </div>
          <div className="evr-contract-sheet__pricing-row">
            <span>Số ngày tính cước</span>
            <strong>{durationInfo.days > 0 ? `${durationInfo.days} ngày` : '—'}</strong>
          </div>
          <div className="evr-contract-sheet__pricing-row evr-contract-sheet__pricing-row--total">
            <span>Tổng chi phí thuê dự kiến</span>
            <strong>{resolvedTotal > 0 ? formatVnd(resolvedTotal) : '0 ₫'}</strong>
          </div>
          {resolvedDeposit > 0 && (
            <>
              <div className="evr-contract-sheet__pricing-row">
                <span>
                  Tiền cọc giữ xe (30%, từ 200.000 ₫ đến tối đa 2.000.000 ₫)
                  {depositStatusText ? ` — ${depositStatusText}` : ''}
                </span>
                <strong>{formatVnd(resolvedDeposit)}</strong>
              </div>
              <div className="evr-contract-sheet__pricing-row">
                <span>Số tiền thực chi thêm dự kiến (nếu đối trừ cọc khi trả xe)</span>
                <strong>{formatVnd(Math.max(0, resolvedTotal - resolvedDeposit))}</strong>
              </div>
            </>
          )}
        </div>
        <ul>
          <li>
            <strong>Hoàn cọc 100%:</strong> Khi Bên B hủy hợp đồng ở trạng thái <strong>Chờ nhận xe (PENDING)</strong> trước giờ nhận xe, hoặc khi Bên A từ chối giao xe do lỗi vận hành phía trạm.
          </li>
          <li>
            <strong>Quyết toán &amp; Hoàn cọc khi trả xe:</strong> Khi xe được bàn giao lại nguyên vẹn theo Biên bản <strong>POST_RENTAL</strong>, tiền cọc được <strong>hoàn lại 100%</strong> (hoặc đối trừ trực tiếp vào hóa đơn thuê xe khi tất toán tại trạm).
          </li>
          <li>
            <strong>Khấu trừ cọc:</strong> Trường hợp phát sinh phụ phí trả xe trễ, thiếu phụ kiện (thẻ xe, cáp sạc), hư hỏng do lỗi chủ quan hoặc phạt nguội, Bên A được quyền khấu trừ khoản tương ứng vào tiền cọc; phần dư hoàn lại Bên B, phần thiếu Bên B thanh toán bổ sung.
          </li>
        </ul>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 4. CHÍNH SÁCH PHẠT TRẢ XE TRỄ HẠN</h4>
        <ul>
          <li>Trễ từ <strong>30 phút đến 60 phút</strong>: Miễn phí (<strong>0 ₫</strong>).</li>
          <li>Trễ từ <strong>trên 1 giờ đến dưới 2 giờ</strong>: Phụ phí <strong>50.000 ₫</strong>.</li>
          <li>Trễ từ <strong>2 giờ đến 24 giờ</strong>: Phụ phí tối đa <strong>100.000 ₫</strong>.</li>
          <li>Trễ <strong>trên 24 giờ</strong>: Phụ phí tối đa <strong>200.000 ₫</strong> (mức trần).</li>
        </ul>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 5. QUY ĐỊNH VỀ PHẠT NGUỘI &amp; VI PHẠM GIAO THÔNG</h4>
        <ul>
          <li>
            Bên B chịu hoàn toàn trách nhiệm hành chính và dân sự đối với mọi vi phạm Luật Giao thông đường bộ (camera phạt nguội, quá tốc độ, vượt đèn đỏ, sai làn, dừng đỗ sai quy định...) phát sinh trong khoảng thời gian từ lúc ký nhận xe đến lúc hoàn tất trả xe.
          </li>
          <li>
            Khi cơ quan chức năng gửi giấy báo phạt nguội (thường sau <strong>07 – 30 ngày</strong> kể từ ngày trả xe), Bên A sẽ gửi thông báo kèm đầy đủ biên bản, hình ảnh, thời gian và địa điểm vi phạm qua Email/Số điện thoại của Bên B.
          </li>
          <li>
            Bên B có nghĩa vụ trực tiếp nộp phạt theo hướng dẫn hoặc chuyển khoản hoàn trả <strong>100% tiền phạt</strong> cho Bên A trong vòng <strong>07 ngày làm việc</strong> kể từ ngày nhận thông báo.
          </li>
          <li>
            Nếu Bên B không hợp tác xử lý quá thời hạn trên, Bên A có quyền gắn cờ cảnh báo rủi ro, tạm khóa tài khoản trên hệ thống EVR Fleet và cung cấp hợp đồng cùng hồ sơ định danh cho cơ quan chức năng theo quy định pháp luật.
          </li>
        </ul>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 6. XỬ LÝ TAI NẠN, SỰ CỐ VÀ HƯ HỎNG PHƯƠNG TIỆN</h4>
        <ul>
          <li>
            <strong>Quy trình xử lý ngay khi có sự cố:</strong> Khi xảy ra va chạm, tai nạn, ngập nước hoặc sự cố bất thường, Bên B phải dừng xe nơi an toàn, giữ nguyên hiện trường, <strong>không tự ý sửa chữa</strong> và gọi ngay Hotline 24/7 của EVR Fleet (<strong>{station?.contactNumber || '1900 6868'}</strong>), đồng thời báo Công an giao thông nếu có bên thứ ba hoặc thiệt hại nghiêm trọng.
          </li>
          <li>
            <strong>Căn cứ đối chiếu hư hỏng:</strong> Thiệt hại được xác định công khai bằng cách đối chiếu giữa <strong>Biên bản bàn giao trước thuê (PRE_RENTAL)</strong> và <strong>Biên bản nhận lại xe (POST_RENTAL)</strong> kèm ảnh chụp thực tế có chữ ký của hai bên.
          </li>
          <li>
            <strong>Hư hỏng do lỗi chủ quan của Bên B:</strong> Bên B chịu chi phí khắc phục theo báo giá xưởng dịch vụ chính hãng (hoặc mức miễn thường bảo hiểm thân vỏ nếu đủ điều kiện bảo hiểm), chi phí cứu hộ, làm lại phụ kiện/thẻ xe/cáp sạc bị mất và phí lưu xưởng trong thời gian sửa chữa (tối đa bằng đơn giá thuê ngày).
          </li>
          <li>
            <strong>Sự cố kỹ thuật khách quan của xe:</strong> Trường hợp xe lỗi kỹ thuật không xuất phát từ lỗi Bên B, Bên A chịu <strong>100% chi phí cứu hộ, sửa chữa</strong> và bố trí đổi xe tương đương hoặc hoàn lại phần tiền thuê tương ứng thời gian gián đoạn.
          </li>
        </ul>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 7. BẢO DƯỠNG ĐỊNH KỲ &amp; QUY ĐỊNH SỬ DỤNG PIN XE ĐIỆN</h4>
        <ul>
          <li>
            <strong>Trách nhiệm bảo dưỡng của Bên A:</strong> EVR Fleet chịu 100% chi phí bảo dưỡng định kỳ, kiểm định an toàn, cập nhật phần mềm và thay thế vật tư hao mòn tự nhiên (lốp, phanh, gạt mưa, kiểm tra hệ thống pin cao áp) trước khi bàn giao xe cho Bên B.
          </li>
          <li>
            <strong>Không tự ý can thiệp kỹ thuật:</strong> Bên B không được tự ý tháo lắp, độ chế, can thiệp hệ thống điện cao áp/pin hoặc đưa xe vào gara bên ngoài sửa chữa khi chưa có sự đồng ý bằng văn bản của Bên A.
          </li>
          <li>
            <strong>Quy định sạc &amp; bảo vệ pin:</strong> Chỉ sạc xe tại trạm sạc EVR Fleet hoặc trụ sạc công cộng đúng chuẩn (<strong>CCS2 / Type 2</strong>); không dùng ổ cắm chắp vá mất an toàn điện. Khuyến nghị sạc khi pin dưới 15–20%; nếu xe hết pin giữa đường do lỗi chủ quan không sạc, Bên B chịu chi phí cứu hộ sạc lưu động.
          </li>
        </ul>
      </section>

      <section className="evr-contract-sheet__clause">
        <h4>ĐIỀU 8. QUYỀN, NGHĨA VỤ VÀ ĐIỀU KHOẢN CHUNG</h4>
        <ul>
          <li>Bên A cam kết bàn giao phương tiện đúng tình trạng kỹ thuật an toàn, đầy đủ giấy tờ lưu hành và lập Biên bản bàn giao xe (Pre-Rental / Post-Rental) cùng Bên B.</li>
          <li>Bên B cam kết cung cấp thông tin cá nhân trung thực, xuất trình <strong>CCCD &amp; Giấy phép lái xe hợp lệ bản gốc</strong> khi nhận xe tại trạm, sử dụng xe đúng mục đích và không cho bên thứ ba thuê lại hoặc cầm cố phương tiện.</li>
          <li>Bên B được quyền điều chỉnh thời gian hoặc hủy hợp đồng miễn phí khi hợp đồng còn ở trạng thái <strong>Chờ nhận xe (PENDING)</strong>.</li>
          <li>Hợp đồng điện tử này có giá trị xác nhận giao dịch trên hệ thống EVR Fleet kể từ thời điểm hai bên hoàn tất ký xác nhận.</li>
        </ul>
      </section>

      <section className="evr-contract-sheet__signatures">
        <div className="evr-contract-sheet__sig-col">
          <span className="evr-contract-sheet__sig-role">ĐẠI DIỆN BÊN B (KHÁCH HÀNG)</span>
          <span className="evr-contract-sheet__sig-sub">(Ký tay hoặc chữ ký điện tử)</span>
          <div className="evr-contract-sheet__sig-box">
            <SignatureDisplay value={renterSignature} alt="Chữ ký khách hàng" emptyText="Chưa ký xác nhận" />
          </div>
          <strong>{user?.name || 'Khách hàng'}</strong>
          {signedAt && <small>Thời điểm ký: {formatDateTimeVi(signedAt)}</small>}
        </div>

        <div className="evr-contract-sheet__sig-col">
          <span className="evr-contract-sheet__sig-role">ĐẠI DIỆN BÊN A (TRẠM EVR FLEET)</span>
          <span className="evr-contract-sheet__sig-sub">(Nhân viên ký xác nhận bàn giao)</span>
          <div className="evr-contract-sheet__sig-box">
            <SignatureDisplay
              value={staffSignature}
              alt="Chữ ký nhân viên trạm"
              emptyText={isDraft ? 'Nhân viên ký khi bàn giao xe' : 'Chờ nhân viên trạm ký'}
            />
          </div>
          <strong>{staff?.name || 'Đại diện trạm EVR Fleet'}</strong>
        </div>
      </section>

      {hasAttachments && (
        <section className="evr-contract-sheet__attachments">
          <h4>HỒ SƠ ĐÍNH KÈM (ẢNH HỢP ĐỒNG, CCCD &amp; BẰNG LÁI XE)</h4>
          <div className="evr-contract-sheet__attachments-grid">
            {resolvedContractPhotoUrl && (
              <figure className="evr-contract-sheet__attachment">
                <figcaption>Ảnh bản hợp đồng đã ký</figcaption>
                <img src={resolvedContractPhotoUrl} alt="Ảnh bản hợp đồng đã ký" />
              </figure>
            )}
            {resolvedIdCardPhotoUrl && (
              <figure className="evr-contract-sheet__attachment">
                <figcaption>Ảnh căn cước công dân (CCCD) khách hàng</figcaption>
                <img src={resolvedIdCardPhotoUrl} alt="Ảnh CCCD khách hàng" />
              </figure>
            )}
            {resolvedLicensePhotoUrl && (
              <figure className="evr-contract-sheet__attachment">
                <figcaption>Ảnh Giấy phép lái xe (GPLX) khách hàng</figcaption>
                <img src={resolvedLicensePhotoUrl} alt="Ảnh GPLX khách hàng" />
              </figure>
            )}
          </div>
        </section>
      )}
    </article>
  );
};

const ContractDocument = ({
  contract,
  station,
  vehicle,
  user,
  staff,
  startTime,
  endTime,
  dailyRate,
  totalPrice,
  depositAmount,
  depositPayment,
  renterSignature,
  staffSignature,
  contractImage,
  isDraft = false,
  compact = false,
  showPrintButton = true,
  title = 'Văn bản Hợp đồng thuê xe điện tử',
}) => {
  const [showFullModal, setShowFullModal] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const resolvedProps = {
    contractId: contract?.contractId,
    isDraft,
    status: contract?.status,
    createdAt: contract?.createdAt,
    signedAt: contract?.signedAt,
    station: station || contract?.station,
    vehicle: vehicle || contract?.vehicle,
    user: user || contract?.user,
    staff: staff || contract?.staff,
    startTime: startTime ?? contract?.startTime,
    endTime: endTime ?? contract?.endTime,
    actualReturnTime: contract?.actualReturnTime,
    dailyRate,
    totalPrice: totalPrice !== undefined ? totalPrice : contract?.totalPrice,
    depositAmount,
    depositPayment,
    renterSignature: renterSignature !== undefined ? renterSignature : contract?.renterSignature,
    staffSignature: staffSignature !== undefined ? staffSignature : contract?.staffSignature,
    contractImage: contractImage !== undefined ? contractImage : contract?.contractImage,
  };

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('evr-printing-contract');
      setIsPrinting(false);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('evr-printing-contract');
    };
  }, []);

  const handlePrint = useCallback(() => {
    setIsPrinting(true);
    document.body.classList.add('evr-printing-contract');
    setTimeout(() => {
      window.print();
    }, 60);
  }, []);

  return (
    <div className="evr-contract-doc-wrapper">
      <div className="evr-contract-doc__toolbar evr-no-print">
        <div className="evr-contract-doc__toolbar-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
          <span>{title}</span>
        </div>

        <div className="evr-contract-doc__toolbar-actions">
          {compact && (
            <button
              type="button"
              className="evr-contract-doc__btn"
              onClick={() => setShowFullModal(true)}
            >
              Xem toàn màn hình
            </button>
          )}
          {showPrintButton && (
            <button
              type="button"
              className="evr-contract-doc__btn evr-contract-doc__btn--primary"
              onClick={handlePrint}
            >
              In / Lưu PDF (A4)
            </button>
          )}
        </div>
      </div>

      <div className={`evr-contract-doc__viewport${compact ? ' evr-contract-doc__viewport--compact' : ''}`}>
        <ContractSheetBody {...resolvedProps} />
      </div>

      {showFullModal &&
        createPortal(
          <div
            className="evr-contract-modal-overlay evr-no-print"
            onClick={() => setShowFullModal(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Xem toàn bộ văn bản hợp đồng"
          >
            <div className="evr-contract-modal" onClick={(e) => e.stopPropagation()}>
              <div className="evr-contract-modal__bar">
                <strong>{title}</strong>
                <div className="evr-contract-doc__toolbar-actions">
                  {showPrintButton && (
                    <button
                      type="button"
                      className="evr-contract-doc__btn evr-contract-doc__btn--primary"
                      onClick={handlePrint}
                    >
                      In / Lưu PDF (A4)
                    </button>
                  )}
                  <button
                    type="button"
                    className="evr-contract-doc__btn"
                    onClick={() => setShowFullModal(false)}
                  >
                    Đóng
                  </button>
                </div>
              </div>
              <div className="evr-contract-modal__content">
                <ContractSheetBody {...resolvedProps} />
              </div>
            </div>
          </div>,
          document.body
        )}

      {isPrinting &&
        createPortal(
          <div className="evr-contract-print-portal">
            <ContractSheetBody {...resolvedProps} />
          </div>,
          document.body
        )}
    </div>
  );
};

export default ContractDocument;
