export const DEFAULT_CATEGORIES = [
  { id: 'mobile-phones', nameEn: 'Mobile Phones', nameNe: 'मोबाइल फोन', subcategories: ['Android Smartphone', 'iPhone', 'Feature Phone', 'Earbuds & Accessories'], isActive: true, sortOrder: 1 },
  { id: 'laptops-electronics', nameEn: 'Laptops & Electronics', nameNe: 'ल्यापटप र इलेक्ट्रोनिक्स', subcategories: ['Laptop', 'Tablet', 'Camera', 'Smartwatch', 'Power Bank'], isActive: true, sortOrder: 2 },
  { id: 'wallets-bags', nameEn: 'Wallets & Bags', nameNe: 'वालेट र झोला', subcategories: ['Leather Wallet', 'Backpack', 'Handbag', 'Luggage / Suitcase'], isActive: true, sortOrder: 3 },
  { id: 'important-documents', nameEn: 'Important Documents', nameNe: 'महत्त्वपूर्ण कागजात', subcategories: ['Bank Cheque / Card', 'Land Ownership', 'Property Papers', 'Medical File'], isActive: true, sortOrder: 4 },
  { id: 'citizenship-certificate', nameEn: 'Citizenship Certificate', nameNe: 'नागरिकता प्रमाणपत्र', subcategories: ['Original Nagarikta', 'Copy / Folder'], isActive: true, sortOrder: 5 },
  { id: 'passport', nameEn: 'Passport', nameNe: 'राहदानी (पासपोर्ट)', subcategories: ['Nepali Passport', 'Foreign Passport', 'Passport Cover'], isActive: true, sortOrder: 6 },
  { id: 'driving-license', nameEn: 'Driving License', nameNe: 'सवारी चालक अनुमतिपत्र', subcategories: ['Smart Card License', 'Trial Slip'], isActive: true, sortOrder: 7 },
  { id: 'national-id-card', nameEn: 'National ID Card', nameNe: 'राष्ट्रिय परिचयपत्र', subcategories: ['NID Card', 'NID Slip'], isActive: true, sortOrder: 8 },
  { id: 'educational-certificates', nameEn: 'Educational Certificates', nameNe: 'शैक्षिक प्रमाणपत्र', subcategories: ['SEE / SLC Marksheet', '+2 Transcript', 'University Degree', 'Student ID'], isActive: true, sortOrder: 9 },
  { id: 'jewellery', nameEn: 'Jewellery', nameNe: 'गहना', subcategories: ['Gold Ring / Chain', 'Silver Ornament', 'Watch', 'Traditional Tilhari'], isActive: true, sortOrder: 10 },
  { id: 'vehicles', nameEn: 'Vehicles', nameNe: 'सवारी साधन', subcategories: ['Motorcycle / Scooter', 'Bicycle', 'Number Plate', 'Bluebook'], isActive: true, sortOrder: 11 },
  { id: 'pets-animals', nameEn: 'Pets & Animals', nameNe: 'घरपालुवा जनावर', subcategories: ['Dog', 'Cat', 'Bird', 'Livestock'], isActive: true, sortOrder: 12 },
  { id: 'clothing', nameEn: 'Clothing', nameNe: 'कपडा', subcategories: ['Jacket / Coat', 'Traditional Attire', 'Shoes', 'Eyeglasses'], isActive: true, sortOrder: 13 },
  { id: 'keys', nameEn: 'Keys', nameNe: 'साँचो', subcategories: ['House Keys', 'Bike / Car Key', 'Office Keychain'], isActive: true, sortOrder: 14 },
  { id: 'books', nameEn: 'Books', nameNe: 'किताब र नोट', subcategories: ['Textbook', 'Notebook / Diary', 'Religious Book'], isActive: true, sortOrder: 15 },
  { id: 'other-belongings', nameEn: 'Other Personal Belongings', nameNe: 'अन्य व्यक्तिगत सामान', subcategories: ['Umbrella', 'Musical Instrument', 'Sports Gear', 'Other'], isActive: true, sortOrder: 16 },
  { id: 'missing-persons', nameEn: 'Missing Persons', nameNe: 'हराएका व्यक्ति', subcategories: ['Adult', 'Minor / Child', 'Senior Citizen'], isActive: true, sortOrder: 17 },
  { id: 'found-persons', nameEn: 'Found Persons', nameNe: 'भेटिएका व्यक्ति', subcategories: ['Unidentified Person', 'Found Child', 'Elderly Person'], isActive: true, sortOrder: 18 },
];

export const EMERGENCY_CONTACTS_NEPAL = [
  { nameEn: 'Nepal Police Emergency', nameNe: 'नेपाल प्रहरी आपतकालीन', number: '100', noteEn: '24/7 Nationwide Emergency & Missing Person Desk', noteNe: '२४ सै घण्टा देशव्यापी प्रहरी सेवा' },
  { nameEn: 'Child Helpline Nepal', nameNe: 'बाल हेल्पलाइन नेपाल', number: '1098', noteEn: 'Dedicated support for missing or found minors', noteNe: 'हराएका वा भेटिएका बालबालिकाको लागि विशेष सेवा' },
  { nameEn: 'Tourist Police Nepal', nameNe: 'पर्यटक प्रहरी नेपाल', number: '1144', noteEn: 'Lost passports & belongings for travellers', noteNe: 'यात्रु र पर्यटकका हराएका कागजात तथा सामानका लागि' },
  { nameEn: 'Metropolitan Traffic Police', nameNe: 'ट्राफिक प्रहरी', number: '103', noteEn: 'Lost items in public buses, taxis, or microbuses', noteNe: 'सार्वजनिक यातायातमा हराएका सामानको जानकारी' },
];

export const DEFAULT_FAQS = [
  {
    id: 'faq-1',
    qEn: 'How does Haraayo Vetiyo AI matching work?',
    qNe: 'हरायो भेटियोको AI मिलान कसरी काम गर्छ?',
    aEn: 'Our matching engine combines multimodal visual/text embeddings (Gemini Embedding 2), item category and color attributes, Nepal district/local-level proximity, travel routes, and date closeness to surface potential LOST and FOUND matches. Matches are always suggestions that both parties verify privately.',
    aNe: 'हाम्रो AI प्रणालीले फोटो र विवरणको अर्थगत विश्लेषण (Gemini Embedding 2), वस्तुको वर्ग, रङ, नेपालको जिल्ला र स्थानीय तहको दूरी, यात्रा मार्ग र मितिको नजिकपन मिलाएर सम्भावित नतिजा देखाउँछ। यी सुझाव मात्र हुन् र दुवै पक्षले प्रमाणित गर्नुपर्छ।',
  },
  {
    id: 'faq-2',
    qEn: 'Is my phone number or document number shown publicly?',
    qNe: 'के मेरो फोन नम्बर वा नागरिकता नम्बर सार्वजनिक रूपमा देखिन्छ?',
    aEn: 'No. Private phone numbers, email addresses, full document/IMEI numbers, and private verification answers are strictly isolated from public feeds and AI matching prompts. You can communicate securely via encrypted in-app chat.',
    aNe: 'होइन। तपाईंको निजी फोन नम्बर, इमेल, नागरिकता/IMEI नम्बर र गोप्य प्रमाणीकरण उत्तरहरू सार्वजनिक सूची वा AI प्रम्प्टमा कहिल्यै देखाइँदैनन्। तपाईं सुरक्षित इन-एप च्याटमार्फत सम्पर्क गर्न सक्नुहुन्छ।',
  },
  {
    id: 'faq-3',
    qEn: 'How do I prove an item belongs to me before meeting?',
    qNe: 'भेटिनु अघि सामान मेरै हो भनेर कसरी प्रमाणित गर्ने?',
    aEn: 'Use the Ownership Verification Claim flow on any FOUND report. You can privately answer the finder’s hidden verification question, share masked serial digits, or upload a purchase receipt photo before agreeing on a public safe meeting spot.',
    aNe: 'भेटिएको पोस्टमा रहेको स्वामित्व प्रमाणीकरण (Claim) प्रक्रिया प्रयोग गर्नुहोस्। त्यहाँ तपाईंले गोप्य प्रश्नको उत्तर, सिरियल नम्बरको आंशिक विवरण वा खरिद बिल निजी रूपमा पठाउन सक्नुहुन्छ।',
  },
  {
    id: 'faq-4',
    qEn: 'Does Haraayo Vetiyo replace a Nepal Police missing person report?',
    qNe: 'के हरायो भेटियोले नेपाल प्रहरीको हराएको व्यक्ति उजुरीलाई प्रतिस्थापन गर्छ?',
    aEn: 'No. Always file an official report with Nepal Police (dial 100 or Child Helpline 1098) immediately for any missing person. Haraayo Vetiyo is a moderated community support tool that amplifies verified alerts responsibly.',
    aNe: 'गर्दैन। व्यक्ति हराएको अवस्थामा तुरुन्त नेपाल प्रहरी (१००) वा बाल हेल्पलाइन (१०९८) मा आधिकारिक उजुरी दिनुहोस्। हरायो भेटियो समुदायमा सुरक्षित रूपमा सूचना फैलाउन सघाउने माध्यम मात्र हो।',
  },
];

export const DEFAULT_AI_WEIGHTS = {
  image: 30,
  description: 25,
  attributes: 15,
  location: 15,
  date: 10,
  metadata: 5,
};
