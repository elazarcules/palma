// @palma-gap connect.apple-share
import UIKit
import UniformTypeIdentifiers

// Feasibility source only. No installed extension, account, persistence or server.
final class ShareViewController: UIViewController {
    private let status = UILabel()
    private let check = UIButton(type: .system)
    private let close = UIButton(type: .system)
    private var progress: Progress?
    private var provider: NSItemProvider?
    private static let fixture = Data("%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 180] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n5 0 obj\n<< /Length 57 >>\nstream\nBT /F1 18 Tf 40 100 Td (Palma synthetic test only) Tj ET\nendstream\nendobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000311 00000 n \ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n417\n%%EOF\n".utf8)
    private func localized(_ en: String, _ he: String) -> String {
        Locale.preferredLanguages.first?.hasPrefix("he") == true ? he : en
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let title = UILabel(); title.text = localized("Palma — test capture","פאלמה — קליטת בדיקה")
        title.font = .preferredFont(forTextStyle: .title2); title.adjustsFontForContentSizeCategory = true
        let note = UILabel(); note.text = localized("Supplied test PDF only. Nothing is saved or uploaded.","קובץ הבדיקה המצורף בלבד. לא מתבצעת שמירה או העלאה.")
        for label in [title,note,status] { label.numberOfLines = 0; label.adjustsFontForContentSizeCategory = true }
        note.font = .preferredFont(forTextStyle: .body); status.font = .preferredFont(forTextStyle: .body)
        check.setTitle(localized("Check test fixture","בדיקת קובץ הבדיקה"), for: .normal)
        close.setTitle(localized("Close","סגירה"), for: .normal)
        check.addTarget(self, action: #selector(verify), for: .touchUpInside)
        close.addTarget(self, action: #selector(finish), for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [title,note,status,check,close]); stack.axis = .vertical; stack.spacing = 16
        let scroll = UIScrollView(); view.addSubview(scroll); scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(stack); stack.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 24),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -24),
            stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -24),
            stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -48),
            check.heightAnchor.constraint(greaterThanOrEqualToConstant: 48), close.heightAnchor.constraint(greaterThanOrEqualToConstant: 48)
        ])
        let items = extensionContext?.inputItems.compactMap { $0 as? NSExtensionItem } ?? []
        let attachments = items.flatMap { $0.attachments ?? [] }
        if items.count == 1, attachments.count == 1, attachments[0].hasItemConformingToTypeIdentifier(UTType.pdf.identifier) {
            provider = attachments[0]
        }
        check.isEnabled = provider != nil
        if provider == nil { status.text = localized("Select the supplied test PDF.","יש לבחור את קובץ הבדיקה המצורף.") }
    }
    @objc private func verify() {
        guard let provider, progress == nil else { return }
        check.isEnabled = false
        status.text = localized("Checking…","בודק…")
        // Read within callback: system may remove the representation immediately after it returns.
        progress = provider.loadFileRepresentation(forTypeIdentifier: UTType.pdf.identifier) { [weak self] url,error in
            var matches = false
            if error == nil, let url, url.isFileURL, let handle = try? FileHandle(forReadingFrom: url) {
                defer { try? handle.close() }
                let data = try? handle.read(upToCount: Self.fixture.count + 1)
                matches = data == Self.fixture
            }
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                self.progress = nil
                self.status.text = matches ? self.localized("Test fixture verified. Not saved or uploaded.","קובץ הבדיקה אומת. לא נשמר ולא הועלה.") : self.localized("Not the exact test fixture.","הקובץ אינו קובץ הבדיקה המדויק.")
                UIAccessibility.post(notification: .announcement, argument: self.status.text)
                self.check.isEnabled = !matches
            }
        }
    }
    @objc private func finish() {
        progress?.cancel()
        extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
    }
}
