# Owner guide (Khuda Bux Babar ke liye)

Website: https://kbuksh1985-ctrl.github.io/masjid-dadu/

Har update teen qadam ka hai:

1. Campaign Manager mein record karein.
2. Save karein.
3. Publish karein (git push).

---

## 1. Campaign Manager kholna

- File: `D:\Masjid-TikTok\campaign-manager\manager.html`. Ise **Chrome ya Edge** mein kholein.
- **"Pick the Masjid-TikTok folder"** dabayein aur `D:\Masjid-TikTok` folder chunein. Browser ijazat maange to "Allow / Edit files" de dein.
- Manager yeh files khud padhta aur save karta hai:
  - Website ka public data: `website\data\`
  - Donors ki private file: `campaign-manager\private\donations-private.json`
- **Private file kabhi website folder mein na daalein, aur kisi ko na bhejein.** Is mein phone numbers aur transaction IDs hote hain.
- Koi password nahi hai, kyunke yeh sirf aap ke computer par chalta hai.

## 2. Donation record karna (Donations tab)

1. Sirf woh raqam likhein jo Easypaisa ya bank mein **sach mein aa chuki** ho. Status: **Confirmed**.
2. Tareekh, raqam aur maqsad likhein. Maqsad mein **Cement** chunein agar donor ne cement ke liye di, warna **General**.
3. Donor ka naam:
   - Website par naam tabhi dikhta hai jab aap **"Donor said yes to showing name"** tick karein.
   - Warna website par "Anonymous" likha jata hai.
4. Laal (private) khaane, yani phone, transaction ID aur note, sirf aap ke computer par rehte hain. Website par kabhi nahi jaate.
5. Ek hi transaction ID do baar daalein to manager rok deta hai.
6. **Agar kisi ne paise ki jagah cement ki boriyan di hain:** Type mein **Materials (in kind)** chunein, item Cement aur boriyon ki ginti likhein. Yeh raqam mein nahi, boriyon mein gina jayega.

## 3. Cement ki qeemat aur target (Progress & prices tab)

- Supplier se **likhi hui qeemat** (quotation) mil jaye to:
  - Expenses tab mein Kind: **Quotation** chun kar record karein. Is se kharcha nahi bharta.
  - Progress tab mein Cement ka **Confirmed unit price** likhein.
- Is ke baad website khud hisaab lagati hai ke donations se kitni boriyan ho gayi hain, aadhi bori tak.
- Marhale (phase) ka target bhi yahin likhein. Jab tak khaali rahega, website "Tay hona baqi" dikhayegi.
- Cement khareedne par likhein: **Purchased**, ginti, tareekh.
- Masjid pohanchne par likhein: **Delivered**, ginti, tareekh.
- Aakhir mein **"Apply changes above"** dabayein.

## 4. Kharcha aur raseed (Expenses tab)

1. Raseed ki photo lein.
2. Photo par phone number, account number aur CNIC **chhupa dein**. Kisi bhi photo editor mein kaala dabba bana dein.
3. Photo ka naam aisa rakhein: `2026-12-10-cement.jpg`. Sirf English huroof, number, `-` aur `_` istemal karein.
4. Photo `D:\Masjid-TikTok\website\receipts\` mein daalein.
5. Manager mein Kind: **Expense**, aur Document: **Receipt**. Ginti, fi bori qeemat aur kul raqam likhein. File ke khaane mein likhein `receipts/2026-12-10-cement.jpg`.

## 5. Update likhna (Updates tab)

- Sirf asal waqiat likhein, jaise "Cement aa gaya" ya "Kaam shuru hua".
- English title zaroori hai. Roman Urdu, Urdu aur Arabic ikhtiyari hain.
- Tasveer lagani ho to woh `website\img\` mein ho, aur yahan us ka naam bina `.jpg` ke likhein.

## 6. Save

**Save / publish** tab mein **"Save to folders"** dabayein.

- Pehle data check hota hai. Koi ghalti ho to save nahi hota aur ghalti ki wazahat dikhti hai.
- **"Download a full private backup"** se poora backup ek file mein mil jata hai. Ise USB ya kisi mehfooz jagah rakhein.

## 7. Publish (website par lana)

PowerShell kholein aur yeh ek ek kar ke chalayein:

```powershell
cd D:\Masjid-TikTok\website
```

```powershell
git add data receipts img
```

```powershell
git commit -m "Donations aur raseedein, 10 Dec"
```

```powershell
git push
```

Website 2 se 5 minute mein update ho jati hai.

## Kabhi na karein

- Zakat qubool na karein, aur kisi ko zakat ka option na batayein.
- Woh donation na likhein jo abhi account mein nahi aayi.
- Andaaze ki qeemat na likhein. Sirf supplier ki likhi qeemat likhein.
- Donor ka naam uski ijazat ke baghair public na karein.
- Raseed par phone, account ya CNIC number dikhta na chhorein.
- Private file GitHub par na daalein.
