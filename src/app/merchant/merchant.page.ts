import { Component, ElementRef, ViewChild } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as QRCode from 'qrcode';

@Component({
  selector: 'app-merchant',
  templateUrl: './merchant.page.html',
  styleUrls: ['./merchant.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class MerchantPage {

  // ✅ static: true → selalu bisa diakses meski di dalam [class.hidden]
  @ViewChild('qrCanvas', { static: true })
  qrCanvas!: ElementRef<HTMLCanvasElement>;

  merchantName: string = '';
  nominal: number | null = null;
  sudahGenerate: boolean = false;
  qrDataString: string = '';

  constructor(private toastCtrl: ToastController) {}

  async generateQR() {
    if (!this.merchantName || this.merchantName.trim() === '') {
      await this.showToast('Masukkan nama merchant dulu!', 'warning');
      return;
    }
    if (!this.nominal || this.nominal <= 0) {
      await this.showToast('Masukkan nominal yang valid!', 'warning');
      return;
    }

    const payload = {
      merchant: this.merchantName.trim(),
      harga: this.nominal
    };

    this.qrDataString = JSON.stringify(payload);

    // ✅ Tampilkan section QR dulu (hilangkan hidden)
    this.sudahGenerate = true;

    // ✅ Tunggu DOM render, baru gambar QR ke canvas
    setTimeout(async () => {
      try {
        const canvas = this.qrCanvas.nativeElement;

        // Pastikan canvas benar-benar ada
        if (!canvas) {
          await this.showToast('Canvas tidak ditemukan!', 'danger');
          return;
        }

        await QRCode.toCanvas(canvas, this.qrDataString, {
          width: 260,
          margin: 2,
          color: {
            dark: '#000000',
            light: '#FFFFFF'
          }
        });

        await this.showToast('QR Code berhasil dibuat! 🎉', 'success');

      } catch (error) {
        console.error('QR Error:', error);
        await this.showToast('Gagal membuat QR Code', 'danger');
      }
    }, 500); // ✅ 500ms cukup untuk DOM render
  }

  // Download QR sebagai PNG
  async downloadQR() {
    if (!this.sudahGenerate || !this.qrDataString) {
      await this.showToast('Generate QR dulu!', 'warning');
      return;
    }

    try {
      const canvas = this.qrCanvas.nativeElement;

      // Cek apakah canvas sudah berisi gambar
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Buat canvas baru dengan padding dan label nama + nominal
      const padding = 30;
      const labelHeight = 90;
      const newCanvas = document.createElement('canvas');
      newCanvas.width = canvas.width + padding * 2;
      newCanvas.height = canvas.height + padding * 2 + labelHeight;

      const newCtx = newCanvas.getContext('2d');
      if (!newCtx) return;

      // Background putih
      newCtx.fillStyle = '#FFFFFF';
      newCtx.fillRect(0, 0, newCanvas.width, newCanvas.height);

      // Salin QR ke canvas baru
      newCtx.drawImage(canvas, padding, padding);

      // Garis pemisah
      newCtx.strokeStyle = '#e5e7eb';
      newCtx.lineWidth = 1;
      newCtx.beginPath();
      newCtx.moveTo(padding, canvas.height + padding + 10);
      newCtx.lineTo(newCanvas.width - padding, canvas.height + padding + 10);
      newCtx.stroke();

      // Teks nama merchant
      newCtx.fillStyle = '#333333';
      newCtx.font = 'bold 15px Arial';
      newCtx.textAlign = 'center';
      newCtx.fillText(
        '🏪 ' + this.merchantName,
        newCanvas.width / 2,
        canvas.height + padding + 38
      );

      // Teks nominal
      newCtx.fillStyle = '#10b981';
      newCtx.font = 'bold 20px Arial';
      newCtx.fillText(
        'Rp ' + this.nominal!.toLocaleString('id-ID'),
        newCanvas.width / 2,
        canvas.height + padding + 70
      );

      // Trigger download
      const link = document.createElement('a');
      link.download = `QRIS-${this.merchantName.replace(/\s+/g, '-')}.png`;
      link.href = newCanvas.toDataURL('image/png');
      link.click();

      await this.showToast('✅ QR Code berhasil didownload!', 'success');

    } catch (error) {
      console.error('Download error:', error);
      await this.showToast('Gagal download!', 'danger');
    }
  }

  // Salin JSON ke clipboard
  async salinDataQR() {
    if (!this.qrDataString) {
      await this.showToast('Generate QR dulu!', 'warning');
      return;
    }

    try {
      await navigator.clipboard.writeText(this.qrDataString);
      await this.showToast('✅ Data QR disalin! Paste di dialog scan.', 'success');
    } catch (error) {
      await this.showToast('Gagal salin. Data: ' + this.qrDataString, 'warning');
    }
  }

  // Reset semua
  async resetForm() {
    this.sudahGenerate = false;
    this.merchantName = '';
    this.nominal = null;
    this.qrDataString = '';

    setTimeout(() => {
      try {
        const canvas = this.qrCanvas.nativeElement;
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      } catch (e) {}
    }, 100);
  }

  async showToast(msg: string, color: string) {
    const toast = await this.toastCtrl.create({
      message: msg,
      duration: 2500,
      color: color,
      position: 'top'
    });
    await toast.present();
  }
}