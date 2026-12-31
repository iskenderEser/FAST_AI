import { NextResponse } from 'next/server'
import { generateText } from '@/lib/aiClient'
import { requireAuth } from '@/lib/auth'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { differences, similarities } = await request.json()

    if (!differences || !similarities) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const prompt = `Sen bir sağlık sektörü iletişim koçusun. Aşağıdaki bağlamı ve kuralları çok iyi anlamanı istiyorum.

BAĞLAM:
- Bu analiz, bir tanıtım temsilcisi ile ziyaret ettiği kişinin iletişim davranışları arasındaki uyumu güçlendirmek amacıyla yapılmaktadır.
- Aşağıdaki veriler, temsilcinin karşısındaki kişiyi gözlemlemesine dayalı subjektif bir analizdir. Kesin doğru değildir, ön fikir niteliğindedir.
- Analizin amacı kural koymak değil, temsilciye "bu görüşmede nasıl daha uyumlu iletişim kurarım" konusunda yol göstermektir.
- Duruş, göz teması, konuşma hızı, sesin hacmi, mimikler, ellerin kullanımı, içerik, kelime sayısı gibi davranışların iletişim psikolojisindeki anlamlarını ve karşılıklarını bilmeli, buna göre yorum yapmalısın.

SİZİN KONFOR ALANINIZ:
${similarities.map(s => `${s.name}: ${s.my} (${s.myLabel})`).join('\n')}
${differences.map(d => `${d.name}: ${d.my} (${d.myLabel})`).join('\n')}

ONUN KONFOR ALANI (gözleme göre):
${similarities.map(s => `${s.name}: ${s.other} (${s.otherLabel})`).join('\n')}
${differences.map(d => `${d.name}: ${d.other} (${d.otherLabel})`).join('\n')}

UYUMLU ALANLAR (ortak zemin — bu davranışlarda değişiklik gerekmez):
${similarities.length > 0 ? similarities.map(s => `${s.name}: Her ikiniz de benzer düzeyde (${s.myLabel})`).join('\n') : 'Yok'}

FARKLI ALANLAR (uyumlanma fırsatı olan davranışlar):
${differences.length > 0 ? differences.map(d => `${d.name}: Siz ${d.my} (${d.myLabel}), O ${d.other} (${d.otherLabel}), Fark: ${d.diff}`).join('\n') : 'Yok'}

Temsilciye, yapacağı tanıtım görüşmesinde farklı olan davranışlarda nasıl uyumlanabileceğine dair geri bildirim yaz.

KURALLAR:
- Her farklı davranış için 2 cümle yaz: ilk cümle ne yapması gerektiğini, ikinci cümle bunun görüşmeye neden yararlı olacağını açıklasın
- Cümle yapısı doğal olsun: "...yapmanız yararlı olabilir, çünkü..." kalıbını temel al ama her seferinde farklı ifadeler kullan
- Saygılı, yapıcı ve nazik bir dil kullan
- Sadece tanıtım görüşmesi sırasında gerçekten uygulanabilecek davranışları öner
- Türkçe dilbilgisi kurallarına uy, anlamsız veya uydurma kelime kullanma
- Ünvan veya rol adı ("doktor", "hekim", "eczacı", "müşteri", "danışan") ve "muhatap" (veya "muhatabınız" vb. hiçbir türevini) KESİNLİKLE KULLANMA; cümleleri doğal Türkçe gizli özne ile kur, özne belirtmek şart olduğunda ise yalnızca "karşınızdaki", "karşınızdakinin" veya "karşınızdaki kişinin" ifadelerini kullan
- "Mümessil" veya "temsilci" yerine "siz" dilini kullan
- Kalıplaşmış, bürokratik dilden kaçın — kısa, akıcı ve anlaşılır yaz

FORMAT (sadece aşağıdaki formatı kullan, başka açıklama ekleme):
[Davranış]: [2 cümle öneri]`

    const suggestions = await generateText(prompt, { temperature: 0.6, maxOutputTokens: 1500 })
    return NextResponse.json({ success: true, suggestions })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}