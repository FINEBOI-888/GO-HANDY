import { useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B', DARK = '#12372B', ORANGE = '#F58A24';
type Product = { id:string; name:string; sku:string; slug:string; vendor_name:string; description:string; category:string; price_ngn:number; compare_at_price_ngn:number|null; stock_qty:number; image_key:string; is_demo:boolean };
const productImages: Record<string, any> = {
  'product-drill-kit': require('../assets/marketplace/product-drill-kit.jpg'),
  'product-plumbing-tools': require('../assets/marketplace/product-plumbing-tools.jpg'),
  'product-handtools': require('../assets/marketplace/product-handtools.jpg'),
};
const money=(n:number)=>'₦'+Number(n||0).toLocaleString('en-NG');
const categories=['All','Tools','Plumbing','Electrical','Home','Electronics','Fashion'];

function ProductCard({item,onOpen,onAdd,busy}:{item:Product;onOpen:()=>void;onAdd:()=>void;busy:boolean}) {
  return <View style={s.productCard}>
    <Pressable onPress={onOpen}>
      <View style={s.artWrap}>
        <Image source={productImages[item.image_key] || productImages['product-handtools']} style={s.productArt} resizeMode="cover"/>
        <View style={s.previewPill}><Text style={s.previewText}>PREVIEW STOCK</Text></View>
        {item.compare_at_price_ngn ? <View style={s.dealTag}><Text style={s.dealText}>OFFER</Text></View> : null}
      </View>
      <Text style={s.vendor}>{item.vendor_name}</Text>
      <Text numberOfLines={2} style={s.productName}>{item.name}</Text>
      <Text style={s.price}>{money(item.price_ngn)}</Text>
      {item.compare_at_price_ngn ? <Text style={s.oldPrice}>{money(item.compare_at_price_ngn)}</Text> : <Text style={s.stock}>{item.stock_qty} preview units</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" style={[s.addButton,busy&&{opacity:.55}]} disabled={busy || item.stock_qty<1} onPress={onAdd}>
      {busy?<ActivityIndicator color="#fff" size="small"/>:<><Feather name="plus" size={15} color="#fff"/><Text style={s.addText}>Add to cart</Text></>}
    </Pressable>
  </View>;
}

export default function MarketplaceScreen() {
  const [products,setProducts]=useState<Product[]>([]);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('All');
  const [selected,setSelected]=useState<Product|null>(null);
  const [cartCount,setCartCount]=useState(0);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');

  async function load() {
    if (!supabase) { setError('Marketplace connection is not configured.'); setLoading(false); return; }
    setLoading(true);
    const [p,u]=await Promise.all([
      supabase.from('marketplace_products').select('id,name,sku,slug,vendor_name,description,category,price_ngn,compare_at_price_ngn,stock_qty,image_key,is_demo').eq('is_active',true).order('created_at',{ascending:false}),
      supabase.auth.getUser()
    ]);
    if (p.error) setError(p.error.message);
    else setProducts((p.data||[]) as Product[]);
    if (u.data.user) {
      const c=await supabase.from('marketplace_cart_items').select('quantity').eq('user_id',u.data.user.id);
      if (!c.error) setCartCount((c.data||[]).reduce((n:any,x:any)=>n+x.quantity,0));
    }
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);

  const visible=useMemo(()=>products.filter(p=>
    (category==='All'||p.category===category) &&
    (query.trim()===''||[p.name,p.vendor_name,p.category,p.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  ),[products,category,query]);

  async function addToCart(item:Product) {
    if (!supabase) return;
    setBusy(item.id); setError(''); setNotice('');
    const {data:auth}=await supabase.auth.getUser();
    if (!auth.user) { setError('Sign in to save items to your cart.'); setBusy(null); return; }
    const {data:existing,error:readError}=await supabase.from('marketplace_cart_items').select('id,quantity').eq('user_id',auth.user.id).eq('product_id',item.id).maybeSingle();
    if (readError) { setError(readError.message); setBusy(null); return; }
    const next=(existing?.quantity||0)+1;
    if (next>99 || next>item.stock_qty) { setError('That quantity is not available in the current preview stock.'); setBusy(null); return; }
    const result=existing
      ? await supabase.from('marketplace_cart_items').update({quantity:next,updated_at:new Date().toISOString()}).eq('id',existing.id)
      : await supabase.from('marketplace_cart_items').insert({user_id:auth.user.id,product_id:item.id,quantity:1});
    if (result.error) setError(result.error.message);
    else { setCartCount(n=>n+1); setNotice(item.name+' added to your saved cart.'); }
    setBusy(null);
  }

  return <View style={s.page}>
    <View style={s.topbar}>
      <Link href="/home" style={s.back}><Feather name="arrow-left" size={17} color={GREEN}/> Home</Link>
      <View style={s.brand}><MaterialCommunityIcons name="shopping-outline" size={20} color="#fff"/><Text style={s.brandText}>GO HANDY <Text style={{color:ORANGE}}>MARKET</Text></Text></View>
      <Link href="/cart" style={s.cart}><Feather name="shopping-cart" size={18} color={DARK}/><Text style={s.cartCount}>{cartCount}</Text></Link>
    </View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.hero}>
        <View style={{flex:1}}>
          <Text style={s.kicker}>GOOD FINDS. LOCAL HANDS.</Text>
          <Text style={s.heroTitle}>Your home, sorted.</Text>
          <Text style={s.heroCopy}>Tools, fittings and everyday essentials from the Go Handy marketplace.</Text>
          <Text style={s.heroFoot}>Built for Naija homes · Prices in naira</Text>
        </View>
        <Image source={productImages['product-drill-kit']} style={s.heroImage} resizeMode="cover"/>
      </View>
      <View style={s.headlineRow}><View style={{flex:1}}><Text style={s.eyebrow}>THE GO HANDY SHOP</Text><Text style={s.heading}>Find it. Add am. Done.</Text><Text style={s.subheading}>A growing collection of practical home and trade essentials.</Text></View><View style={s.sparkle}><Feather name="zap" color={ORANGE} size={21}/></View></View>
      <View style={s.search}><Feather name="search" size={18} color="#819088"/><TextInput value={query} onChangeText={setQuery} placeholder="Search tools, fittings and essentials" placeholderTextColor="#9AA69F" style={s.searchInput}/></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {categories.map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={[s.chip,category===c&&s.chipActive]}><Text style={[s.chipText,category===c&&s.chipTextActive]}>{c}</Text></Pressable>)}
      </ScrollView>
      <View style={s.sectionHead}><Text style={s.sectionTitle}>{category==='All'?'Popular right now':category}</Text><Text style={s.muted}>{visible.length} items</Text></View>
      {loading ? <View style={s.center}><ActivityIndicator color={GREEN}/><Text style={s.muted}>Loading marketplace...</Text></View> :
        <View style={s.grid}>{visible.map(item=><View key={item.id} style={s.gridItem}><ProductCard item={item} busy={busy===item.id} onOpen={()=>setSelected(item)} onAdd={()=>void addToCart(item)}/></View>)}</View>}
      {!loading && visible.length===0 ? <View style={s.empty}><Feather name="search" size={24} color="#8A9991"/><Text style={s.emptyTitle}>Nothing here yet</Text><Text style={s.muted}>Try another category or search term.</Text></View>:null}
      {!!notice && <Text style={s.success}>{notice}</Text>}
      {!!error && <Text style={s.error}>{error}</Text>}
      <View style={s.previewNotice}><Feather name="info" color={GREEN} size={17}/><Text style={s.previewNoticeText}>These are Go Handy preview listings with illustrative product photos, sample seller labels and test stock. Real seller inventory will replace them as vendors are approved.</Text></View>
      <Link href="/cart" style={s.checkoutLink}>View saved cart and checkout <Feather name="arrow-right" size={14}/></Link>
      <Link href="/customer" style={s.servicesLink}>Need a professional instead? Explore services →</Link>
    </ScrollView>
    <Modal visible={!!selected} transparent animationType="slide" onRequestClose={()=>setSelected(null)}>
      <View style={s.modalShade}><View style={s.modalCard}>
        <Pressable style={s.close} onPress={()=>setSelected(null)}><Feather name="x" size={20} color={DARK}/></Pressable>
        {selected && <>
          <Image source={productImages[selected.image_key]||productImages['product-handtools']} style={s.modalImage} resizeMode="cover"/>
          <Text style={s.vendor}>{selected.vendor_name} · Preview seller</Text><Text style={s.modalTitle}>{selected.name}</Text>
          <Text style={s.modalPrice}>{money(selected.price_ngn)}</Text><Text style={s.modalCopy}>{selected.description}</Text>
          <Text style={s.modalStock}>{selected.stock_qty} sample units shown · final stock confirmed by seller at launch</Text>
          <Pressable style={s.modalAdd} onPress={()=>{setSelected(null);void addToCart(selected);}}><Feather name="shopping-cart" size={16} color="#fff"/><Text style={s.modalAddText}>Add to cart</Text></Pressable>
        </>}
      </View></View>
    </Modal>
  </View>;
}

const s=StyleSheet.create({
  page:{flex:1,backgroundColor:'#F4F7F5'},topbar:{height:64,backgroundColor:'#fff',paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#E5ECE7'},back:{flexDirection:'row',alignItems:'center',gap:5,color:GREEN,fontSize:11,fontWeight:'800'},brand:{flexDirection:'row',alignItems:'center',gap:7,backgroundColor:DARK,paddingHorizontal:12,paddingVertical:9,borderRadius:12},brandText:{fontSize:11,fontWeight:'900',color:'#fff',letterSpacing:.5},cart:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#FFF0D8',padding:10,borderRadius:12},cartCount:{fontSize:12,fontWeight:'900',color:DARK},
  content:{padding:17,paddingBottom:38,maxWidth:1120,width:'100%',alignSelf:'center'},hero:{backgroundColor:'#0E392C',borderRadius:22,padding:18,minHeight:160,flexDirection:'row',alignItems:'center',gap:14,marginBottom:22,overflow:'hidden'},kicker:{fontSize:8,fontWeight:'900',letterSpacing:1.8,color:'#A9D8BA'},heroTitle:{fontSize:28,lineHeight:32,fontWeight:'900',color:'#fff',marginTop:9},heroCopy:{fontSize:11,lineHeight:17,color:'#DFEEE4',marginTop:6,maxWidth:300},heroFoot:{fontSize:8,color:'#C1D8C9',marginTop:11,fontWeight:'800'},heroImage:{width:116,height:116,borderRadius:18,transform:[{rotate:'3deg'}]},headlineRow:{flexDirection:'row',alignItems:'center',marginBottom:15},eyebrow:{fontSize:8,fontWeight:'900',letterSpacing:1.7,color:GREEN},heading:{fontSize:26,fontWeight:'900',color:DARK,marginTop:5},subheading:{fontSize:11,color:'#75847D',marginTop:4,lineHeight:17},sparkle:{width:42,height:42,borderRadius:14,backgroundColor:'#FFF0D8',alignItems:'center',justifyContent:'center'},
  search:{height:49,backgroundColor:'#fff',borderRadius:13,borderWidth:1,borderColor:'#E4EBE6',paddingHorizontal:13,flexDirection:'row',alignItems:'center',gap:9,marginBottom:6},searchInput:{flex:1,fontSize:12,color:DARK},chips:{gap:8,paddingVertical:12},chip:{paddingHorizontal:15,paddingVertical:9,borderRadius:20,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},chipActive:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:10,fontWeight:'800',color:'#65756C'},chipTextActive:{color:'#fff'},sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:9,marginBottom:10},sectionTitle:{fontSize:16,fontWeight:'900',color:DARK},muted:{fontSize:9,color:'#829188'},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:12},gridItem:{width:'48.7%'},productCard:{backgroundColor:'#fff',borderRadius:17,padding:9,borderWidth:1,borderColor:'#E6ECE8'},artWrap:{height:145,borderRadius:12,overflow:'hidden',position:'relative',backgroundColor:'#EAF3ED'},productArt:{width:'100%',height:'100%'},previewPill:{position:'absolute',bottom:7,left:7,backgroundColor:'#12372BDD',paddingHorizontal:7,paddingVertical:4,borderRadius:6},previewText:{fontSize:7,fontWeight:'900',color:'#fff',letterSpacing:.6},dealTag:{position:'absolute',top:7,right:7,backgroundColor:ORANGE,paddingHorizontal:7,paddingVertical:4,borderRadius:6},dealText:{fontSize:7,fontWeight:'900',color:DARK},vendor:{fontSize:8,fontWeight:'900',color:GREEN,marginTop:9},productName:{fontSize:12,fontWeight:'900',color:DARK,minHeight:33,marginTop:3},price:{fontSize:16,fontWeight:'900',color:DARK,marginTop:4},oldPrice:{fontSize:9,color:'#89958E',textDecorationLine:'line-through',marginTop:2},stock:{fontSize:8,color:'#89958E',marginTop:6},addButton:{height:37,backgroundColor:GREEN,borderRadius:10,marginTop:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},addText:{fontSize:10,fontWeight:'900',color:'#fff'},center:{padding:34,alignItems:'center',gap:10},empty:{alignItems:'center',padding:35,gap:8},emptyTitle:{fontSize:15,fontWeight:'900',color:DARK},success:{fontSize:10,color:GREEN,backgroundColor:'#E6F4EA',padding:11,borderRadius:10,marginTop:12},error:{fontSize:10,color:'#9B2C24',backgroundColor:'#FDECEB',padding:11,borderRadius:10,marginTop:12},previewNotice:{marginTop:19,padding:12,backgroundColor:'#E7F1EA',borderRadius:12,flexDirection:'row',gap:9,alignItems:'flex-start'},previewNoticeText:{flex:1,fontSize:9,lineHeight:15,color:'#52635A'},checkoutLink:{fontSize:11,fontWeight:'900',color:GREEN,textAlign:'center',marginTop:18},servicesLink:{fontSize:10,fontWeight:'800',color:'#77857D',textAlign:'center',marginTop:13},modalShade:{flex:1,backgroundColor:'#0009',justifyContent:'flex-end'},modalCard:{backgroundColor:'#fff',borderTopLeftRadius:23,borderTopRightRadius:23,padding:20,paddingBottom:32},close:{alignSelf:'flex-end',padding:5},modalImage:{height:190,width:'100%',borderRadius:16,marginBottom:12},modalTitle:{fontSize:21,fontWeight:'900',color:DARK,marginTop:4},modalPrice:{fontSize:21,fontWeight:'900',color:DARK,marginTop:8},modalCopy:{fontSize:11,lineHeight:17,color:'#75847D',marginTop:9},modalStock:{fontSize:9,color:'#75847D',marginTop:12},modalAdd:{height:48,backgroundColor:GREEN,borderRadius:12,marginTop:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},modalAddText:{fontSize:12,fontWeight:'900',color:'#fff'}
});
