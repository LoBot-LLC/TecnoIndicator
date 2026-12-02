import type { AlertInput, AlertPayload } from "../../lib/alerts/types";
import { ALERT_UNITS } from "../../lib/alerts/types";

const en = {
  nav: "Alerts", title: "Forecast price alerts", eyebrow: "YOUR PRICE WATCHLIST",
  description: "Watch a forecast band by commodity, region and inclusive year range. Alerts use the server forecast in USD, not chart animation or display-currency conversions.",
  policy: "A notification is created when any year first matches. A condition already met at creation triggers on the first check. It re-arms only after every selected year stops matching. Saving changes or resuming a rule re-arms it.",
  unavailable: "Alerts are not configured on this deployment. Set up Supabase and apply the price-alert migration to enable them. The rest of the dashboard still works.",
  error: "Alerts could not be loaded. Your saved rules have not been changed.",
  signIn: "Sign in to save alerts", email: "Account email", code: "Email verification code", sendCode: "Send sign-in email", verify: "Verify code", codeSent: "Check your email for a sign-in link or verification code.",
  signOut: "Sign out", signedIn: "Signed in as", authFailed: "Sign-in failed or is temporarily rate-limited. Check your code or request a new email.",
  newRule: "Create an alert", editRule: "Edit alert", commodity: "Commodity", region: "Region", band: "Forecast band", comparison: "Condition", threshold: "Threshold", yearStart: "From year", yearEnd: "Through year",
  above: "Price exceeds", below: "Price drops below", min: "Lower band", avg: "Average", max: "Upper band", enabled: "Enabled", emailEnabled: "Also email my verified account", emailUnavailable: "Email delivery is not configured; in-app alerts are available.",
  save: "Save alert", cancel: "Cancel", edit: "Edit", pause: "Pause", resume: "Resume", remove: "Delete", confirmDelete: "Delete this rule and its notification history?", busy: "Working…",
  rules: "Saved rules", noRules: "No rules yet. Add your first threshold above.", history: "Notifications", noEvents: "No threshold crossings yet.", read: "Mark read", unread: "Unread", refresh: "Check now", refreshing: "Checking…",
  lastChecked: "Last checked", never: "Not checked yet", ruleExpired: "Year range expired", active: "Watching", met: "Condition met", paused: "Paused", matched: "Matched forecast", year: "Year", forecastAt: "Forecast generated", model: "Model forecast", fallback: "Fallback forecast (not a live-price guarantee)",
  skipped: "In-app only", pending: "Email queued", sending: "Email sending", sent: "Email accepted", failed: "Email delivery failed", expired: "Email retry window expired",
  alerts_unavailable: "Alerts are temporarily unavailable. Check the database setup and try again.", email_unavailable: "Email delivery is unavailable. Turn off email to save an in-app alert.", invalid_alert: "Choose a positive USD threshold and a valid year range within the current 10-year forecast.", alert_limit: "You can save up to 50 rules. Delete a rule before adding another.", sign_in_required: "Your session expired. Sign in again.", not_found: "This item no longer exists or is not accessible.", forbidden: "The request could not be verified. Reload this page and try again.",
  poll: "Checked every 2 minutes while this panel is open; scheduled checks also run when you are away. Only the latest 50 notifications are shown.",
  oil: "Oil", electricity: "Electricity", water: "Water", global: "Global", asia: "Asia", europe: "Europe", africa: "Africa", americas: "Americas", oceania: "Oceania",
};
type Copy = Record<keyof typeof en, string>;
const es: Copy = {
  nav: "Alertas", title: "Alertas de precios previstos", eyebrow: "TU LISTA DE SEGUIMIENTO",
  description: "Sigue una banda de previsión por producto, región e intervalo de años inclusivo. Las alertas usan la previsión del servidor en USD, no la animación ni la moneda de visualización.",
  policy: "Se notifica cuando algún año cumple la condición por primera vez, incluso en la primera evaluación. Se reactiva cuando ningún año la cumple. Guardar cambios o reanudar una regla la reactiva.",
  unavailable: "Las alertas no están configuradas. Configura Supabase y aplica la migración de alertas. El resto del panel sigue funcionando.", error: "No se pudieron cargar las alertas. Tus reglas guardadas no han cambiado.",
  signIn: "Inicia sesión para guardar alertas", email: "Correo de la cuenta", code: "Código de verificación", sendCode: "Enviar correo de acceso", verify: "Verificar código", codeSent: "Revisa tu correo para ver el enlace o código de acceso.", signOut: "Cerrar sesión", signedIn: "Sesión iniciada como", authFailed: "Error de acceso o límite temporal de solicitudes. Revisa el código o solicita otro correo.",
  newRule: "Crear una alerta", editRule: "Editar alerta", commodity: "Producto", region: "Región", band: "Banda de previsión", comparison: "Condición", threshold: "Umbral", yearStart: "Desde el año", yearEnd: "Hasta el año",
  above: "El precio supera", below: "El precio cae por debajo de", min: "Banda inferior", avg: "Promedio", max: "Banda superior", enabled: "Activada", emailEnabled: "Enviar también a mi correo verificado", emailUnavailable: "El correo no está configurado; las alertas en la aplicación están disponibles.",
  save: "Guardar alerta", cancel: "Cancelar", edit: "Editar", pause: "Pausar", resume: "Reanudar", remove: "Eliminar", confirmDelete: "¿Eliminar esta regla y su historial de notificaciones?", busy: "Procesando…",
  rules: "Reglas guardadas", noRules: "No hay reglas. Añade tu primer umbral arriba.", history: "Notificaciones", noEvents: "Aún no hay cruces del umbral.", read: "Marcar como leída", unread: "Sin leer", refresh: "Comprobar ahora", refreshing: "Comprobando…",
  lastChecked: "Última comprobación", never: "Sin comprobar", ruleExpired: "Intervalo de años caducado", active: "En seguimiento", met: "Condición cumplida", paused: "Pausada", matched: "Previsión coincidente", year: "Año", forecastAt: "Previsión generada", model: "Previsión del modelo", fallback: "Previsión de respaldo (no garantiza precios en vivo)",
  skipped: "Solo en la aplicación", pending: "Correo en cola", sending: "Enviando correo", sent: "Correo aceptado", failed: "Error de envío de correo", expired: "Ventana de reintento caducada",
  alerts_unavailable: "Las alertas no están disponibles temporalmente. Revisa la configuración de la base de datos.", email_unavailable: "El correo no está disponible. Desactívalo para guardar una alerta en la aplicación.", invalid_alert: "Elige un umbral positivo en USD y años válidos dentro de la previsión actual de 10 años.", alert_limit: "Puedes guardar hasta 50 reglas. Elimina una para añadir otra.", sign_in_required: "Tu sesión ha caducado. Inicia sesión de nuevo.", not_found: "El elemento ya no existe o no es accesible.", forbidden: "No se pudo verificar la solicitud. Recarga la página.",
  poll: "Se comprueba cada 2 minutos con este panel abierto; las comprobaciones programadas continúan en tu ausencia. Se muestran las últimas 50 notificaciones.",
  oil: "Petróleo", electricity: "Electricidad", water: "Agua", global: "Global", asia: "Asia", europe: "Europa", africa: "África", americas: "Américas", oceania: "Oceanía",
};
const vi: Copy = {
  nav: "Cảnh báo", title: "Cảnh báo giá dự báo", eyebrow: "DANH SÁCH THEO DÕI GIÁ",
  description: "Theo dõi dải dự báo theo hàng hóa, khu vực và khoảng năm bao gồm hai đầu. Cảnh báo dùng dự báo máy chủ bằng USD, không dùng hiệu ứng biểu đồ hay quy đổi tiền hiển thị.",
  policy: "Thông báo khi bất kỳ năm nào lần đầu thỏa điều kiện, kể cả lần kiểm tra đầu tiên. Cảnh báo được kích hoạt lại khi tất cả các năm không còn thỏa điều kiện. Lưu thay đổi hoặc tiếp tục quy tắc sẽ kích hoạt lại.",
  unavailable: "Chưa cấu hình cảnh báo. Hãy thiết lập Supabase và áp dụng migration cảnh báo. Các tính năng khác vẫn hoạt động.", error: "Không thể tải cảnh báo. Quy tắc đã lưu không bị thay đổi.",
  signIn: "Đăng nhập để lưu cảnh báo", email: "Email tài khoản", code: "Mã xác minh email", sendCode: "Gửi email đăng nhập", verify: "Xác minh mã", codeSent: "Kiểm tra email để lấy liên kết hoặc mã đăng nhập.", signOut: "Đăng xuất", signedIn: "Đã đăng nhập với", authFailed: "Đăng nhập thất bại hoặc tạm giới hạn yêu cầu. Kiểm tra mã hoặc yêu cầu email mới.",
  newRule: "Tạo cảnh báo", editRule: "Sửa cảnh báo", commodity: "Hàng hóa", region: "Khu vực", band: "Dải dự báo", comparison: "Điều kiện", threshold: "Ngưỡng", yearStart: "Từ năm", yearEnd: "Đến hết năm",
  above: "Giá vượt", below: "Giá giảm dưới", min: "Dải dưới", avg: "Trung bình", max: "Dải trên", enabled: "Bật", emailEnabled: "Gửi thêm đến email tài khoản đã xác minh", emailUnavailable: "Chưa cấu hình gửi email; vẫn có thể nhận cảnh báo trong ứng dụng.",
  save: "Lưu cảnh báo", cancel: "Hủy", edit: "Sửa", pause: "Tạm dừng", resume: "Tiếp tục", remove: "Xóa", confirmDelete: "Xóa quy tắc này và lịch sử thông báo?", busy: "Đang xử lý…",
  rules: "Quy tắc đã lưu", noRules: "Chưa có quy tắc. Hãy thêm ngưỡng đầu tiên ở trên.", history: "Thông báo", noEvents: "Chưa có lần vượt ngưỡng nào.", read: "Đánh dấu đã đọc", unread: "Chưa đọc", refresh: "Kiểm tra ngay", refreshing: "Đang kiểm tra…",
  lastChecked: "Kiểm tra gần nhất", never: "Chưa kiểm tra", ruleExpired: "Khoảng năm đã hết hạn", active: "Đang theo dõi", met: "Đã thỏa điều kiện", paused: "Đã tạm dừng", matched: "Dự báo khớp", year: "Năm", forecastAt: "Thời điểm dự báo", model: "Dự báo mô hình", fallback: "Dự báo dự phòng (không bảo đảm giá trực tiếp)",
  skipped: "Chỉ trong ứng dụng", pending: "Email đang chờ", sending: "Đang gửi email", sent: "Email đã được chấp nhận", failed: "Gửi email thất bại", expired: "Đã hết thời gian thử gửi lại",
  alerts_unavailable: "Cảnh báo tạm thời không khả dụng. Kiểm tra cấu hình cơ sở dữ liệu và thử lại.", email_unavailable: "Không thể gửi email. Tắt email để lưu cảnh báo trong ứng dụng.", invalid_alert: "Chọn ngưỡng USD dương và khoảng năm hợp lệ trong dự báo 10 năm hiện tại.", alert_limit: "Tối đa 50 quy tắc. Xóa một quy tắc trước khi thêm mới.", sign_in_required: "Phiên đã hết hạn. Vui lòng đăng nhập lại.", not_found: "Mục này không còn tồn tại hoặc không thể truy cập.", forbidden: "Không thể xác minh yêu cầu. Hãy tải lại trang.",
  poll: "Kiểm tra mỗi 2 phút khi mở bảng; tác vụ định kỳ vẫn chạy khi bạn vắng mặt. Hiển thị 50 thông báo mới nhất.",
  oil: "Dầu", electricity: "Điện", water: "Nước", global: "Toàn cầu", asia: "Châu Á", europe: "Châu Âu", africa: "Châu Phi", americas: "Châu Mỹ", oceania: "Châu Đại Dương",
};
export const alertCopy = { en, es, vi };
export type AlertCopy = Copy;

export function describeAlert(rule: AlertInput, language: "en" | "es" | "vi") {
  const c = alertCopy[language];
  return `${c[rule.commodity]} · ${c[rule.region]} · ${c[rule.band]} · ${c[rule.comparison]} ${rule.threshold} ${ALERT_UNITS[rule.commodity]} · ${rule.year_start}–${rule.year_end}`;
}
export function alertEmail(payload: AlertPayload) {
  const c = alertCopy[payload.language];
  return {
    subject: `${c.title}: ${c[payload.commodity]}`,
    text: `${describeAlert(payload, payload.language)}\n${c.matched}: ${payload.value} ${ALERT_UNITS[payload.commodity]} (${c.year}: ${payload.year})\n${c.forecastAt}: ${payload.forecast_generated_at}\n${c[payload.served_from]}\n\n${c.policy}`,
  };
}
