import { Component, OnInit, ElementRef, ViewChild } from '@angular/core';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import jsQR from 'jsqr';

interface TransactionHistory {
  waktu: string;
  nominal: number;
  merchant: string;
}

interface QRPayload {
  merchant: string;
  harga: number;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule],
})
export class HomePage implements OnInit {

  @ViewChild('fileInput', { static: true })
  fileInput!: ElementRef<HTMLInputElement>;

  @ViewChild('hiddenCanvas', { static: true })
  hiddenCanvas!: ElementRef<HTMLCanvasElement>;

  saldo: number = 100000;
  history: TransactionHistory[] = [];
  isScanning: boolean = false;

  constructor(
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    const savedSaldo = localStorage.getItem('saldo');
    const savedHistory = localStorage.getItem('history');
    if (savedSaldo) this.saldo = parseFloat(savedSaldo);
    if (savedHistory) this.history = JSON.parse(savedHistory);
  }

  saveData() {
    localStorage.setItem('saldo', this.saldo.toString());
    localStorage.setItem('history', JSON.stringify(this.history));
  }

  goToMerchant() {
    this.router.navigate(['/merchant']);
  }

  // ✅ Klik tombol scan → buka pilihan metode
  async scanQR() {
    const alert = await this.alertCtrl.create({
      header: '📷 Scan QRIS',
      message: 'Pilih metode scan:',
      buttons: [
        {
          text: '🖼️ Import dari Galeri',
          handler: () => {
            this.scanDariGaleri();
          }
        },
        {
          text: '⌨️ Input Manual',
          handler: () => {
            this.inputManual();
          }
        },
        {
          text: 'Batal',
          role: 'cancel'
        }
      ]
    });
    await alert.present();
  }

  // ✅ Scan dari gambar galeri menggunakan jsQR
  scanDariGaleri() {
    // Trigger file input
    this.fileInput.nativeElement.click();
  }

  // ✅ Handler saat gambar dipilih
  async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];

    // Validasi file adalah gambar
    if (!file.type.startsWith('image/')) {
      await this.tampilkanToast('File harus berupa gambar!', 'danger');
      return;
    }

    this.isScanning = true;
    await this.tampilkanToast('🔍 Membaca QR Code...', 'primary');

    try {
      const result = await this.readQRFromImage(file);

      if (result) {
        await this.prosesPembayaran(result);
      } else {
        await this.tampilkanToast('❌ QR Code tidak ditemukan dalam gambar!', 'danger');
      }
    } catch (error) {
      await this.tampilkanToast('❌ Gagal membaca gambar!', 'danger');
    } finally {
      this.isScanning = false;
      // Reset file input supaya bisa pilih file yang sama lagi
      input.value = '';
    }
  }

  // ✅ Core: Baca QR dari file gambar menggunakan jsQR
  readQRFromImage(file: File): Promise<string | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        const img = new Image();

        img.onload = () => {
          // Gambar ke canvas
          const canvas = this.hiddenCanvas.nativeElement;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            resolve(null);
            return;
          }

          // Set ukuran canvas sesuai gambar
          canvas.width = img.width;
          canvas.height = img.height;
          ctx.drawImage(img, 0, 0);

          // Ambil pixel data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

          // jsQR scan pixel data
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });

          if (code) {
            resolve(code.data);
          } else {
            // Coba sekali lagi dengan inversionAttempts berbeda
            const code2 = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'attemptBoth',
            });
            resolve(code2 ? code2.data : null);
          }
        };

        img.onerror = () => resolve(null);
        img.src = e.target?.result as string;
      };

      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  // Input manual untuk testing
  async inputManual() {
    const alert = await this.alertCtrl.create({
      header: '⌨️ Input Manual',
      message: 'Paste data QR Code di sini:',
      inputs: [
        {
          name: 'qrData',
          type: 'textarea',
          placeholder: '{"merchant":"Bakso Pak Kumis","harga":25000}',
        }
      ],
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Proses',
          handler: (data) => {
            if (data.qrData && data.qrData.trim() !== '') {
              this.prosesPembayaran(data.qrData.trim());
            } else {
              this.tampilkanToast('Data tidak boleh kosong!', 'warning');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  // Proses pembayaran dari hasil scan
  async prosesPembayaran(scannedData: string) {
    try {
      const qrPayload: QRPayload = JSON.parse(scannedData);

      if (!qrPayload.merchant || !qrPayload.harga) {
        await this.tampilkanToast('Format QR tidak valid!', 'danger');
        return;
      }

      const merchant = qrPayload.merchant;
      const bayar = Number(qrPayload.harga);

      if (bayar <= 0) {
        await this.tampilkanToast('Nominal tidak valid!', 'danger');
        return;
      }

      const alert = await this.alertCtrl.create({
        header: '💳 Konfirmasi Pembayaran',
        message: `
          <div style="text-align:left; line-height:2;">
            <b>Merchant:</b> ${merchant}<br>
            <b>Nominal:</b> Rp ${bayar.toLocaleString('id-ID')}<br>
            <b>Saldo kamu:</b> Rp ${this.saldo.toLocaleString('id-ID')}
          </div>
        `,
        buttons: [
          { text: 'Batal', role: 'cancel' },
          {
            text: '✅ Bayar',
            handler: () => {
              this.eksekusiPembayaran(merchant, bayar);
            }
          }
        ]
      });
      await alert.present();

    } catch (error) {
      await this.tampilkanToast('QR Code tidak valid! Harus format JSON.', 'danger');
    }
  }

  eksekusiPembayaran(merchant: string, bayar: number) {
    if (this.saldo >= bayar) {
      this.saldo -= bayar;
      this.history.unshift({
        waktu: new Date().toLocaleString('id-ID'),
        nominal: bayar,
        merchant: merchant
      });
      this.saveData();
      this.tampilkanToast(
        `✅ Berhasil bayar Rp ${bayar.toLocaleString('id-ID')} ke ${merchant}!`,
        'success'
      );
    } else {
      const kurang = bayar - this.saldo;
      this.tampilkanToast(
        `❌ Saldo kurang! Butuh Rp ${kurang.toLocaleString('id-ID')} lagi`,
        'danger'
      );
    }
  }

  async resetData() {
    const alert = await this.alertCtrl.create({
      header: 'Reset Data?',
      message: 'Saldo kembali ke Rp 100.000 dan history dihapus.',
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Reset',
          handler: () => {
            this.saldo = 100000;
            this.history = [];
            localStorage.removeItem('saldo');
            localStorage.removeItem('history');
            this.tampilkanToast('Data berhasil direset!', 'success');
          }
        }
      ]
    });
    await alert.present();
  }

  async tampilkanToast(msg: string, color: string) {
    const toast = await this.toastCtrl.create({
      message: msg,
      duration: 3000,
      color: color,
      position: 'top'
    });
    await toast.present();
  }
}