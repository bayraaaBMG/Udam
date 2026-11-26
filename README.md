# Udam

Гэр бүлийн мөнхийн сан — дурсамж (зураг, видео, дуу хоолой, тэмдэглэл, баримт), интерактив угийн мод, өв залгамжлал ба хандах эрх.

## Vercel дээр байршуулах

1. **Төсөл импортлох** — [vercel.com/new](https://vercel.com/new) → GitHub-аас `bayraaaBMG/Udam`-ийг сонгоно.
   Framework, build тохиргоог өөрчлөх шаардлагагүй (`vercel.json`-д бий).
2. **Өгөгдлийн сан холбох** — Vercel төсөл → **Storage** → **Neon (Postgres)** → Create/Connect.
   Энэ нь `DATABASE_URL`-ийг автоматаар нэмнэ. Өгөгдлийн сангүйгээр апп ажиллахгүй.
3. **Файл хадгалах сан холбох** — Storage → **Blob** → Create → төсөлдөө Connect.
   Энэ нь `BLOB_READ_WRITE_TOKEN`-ийг нэмнэ. Зураг, видео, аудио, PDF энд хадгалагдана
   (үнэгүй багц 1 GB). Үүнгүйгээр зөвхөн жижигрүүлсэн зураг хадгалагдана.
4. **Environment Variables** (Settings → Environment Variables) нэмэх:

   | Нэр | Утга |
   | --- | --- |
   | `BETTER_AUTH_SECRET` | 32+ тэмдэгттэй санамсаргүй мөр (`openssl rand -hex 32`) |
   | `BETTER_AUTH_URL` | Аппын хаяг, жишээ нь `https://udam.vercel.app` |
   | `VITE_SOCIAL_LOGIN` | `false` — Google/X товчийг нуух (Grok-оос гадуур ажиллахгүй) |

5. **Deploy** дарна. Build хийх үед `migrations/*.sql` өгөгдлийн санд автоматаар хэрэглэгдэнэ.
   Хувьсагч нэмсний/өөрчилсний дараа **Redeploy** хийнэ.

Анх бүртгүүлсэн хүн овгийн админ болно. Нэвтрэлт нь и-мэйл + нууц үгээр.

## Локал хөгжүүлэлт

```sh
npm install
npm run dev      # http://localhost:8080
npm run build
```
