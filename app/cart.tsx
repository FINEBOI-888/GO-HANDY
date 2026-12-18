import { useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN='#075B3B', DARK='#12372B', ORANGE='#F58A24', DELIVERY=2500;
const images:Record<string,any>={
  'product-drill-kit':require('../assets/marketplace/product-drill-kit.jpg'),
  'product-plumbing-tools':require('../assets/marketplace/product-plumbing-tools.jpg'),
  'product-handtools':require('../assets/marketplace/product-handtools.jpg')
};
const money=(n:number)=>'₦'+Number(n||0).toLocaleString('en-NG');
type CartItem={id:string;quantity:number;product:{id:string;name:string;description:string;price_ngn:number;stock_qty:number;image_key:string;is_demo:boolean}|null};

export default function CartScreen(){
  const [items,setItems]=useState<CartItem[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [gateway,setGateway]=useState<'paystack'|'flutterwave'>('paystack');
  const [name,setName]=useState('');
  const [phone,setPhone]=useState('');
  const [address,setAddress]=useState('');
  const [city,setCity]=useState('Port Harcourt');
  const [state,setState]=useState('Rivers');
  const [note,setNote]=useState('');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  async function load(){
    if(!supabase){setError('Supabase is not configured.');setLoading(false);return;}
    setLoading(true);
    const {data:auth}=await supabase.auth.getUser();
    if(!auth.user){setError('Please sign in to view your cart.');setLoading(false);return;}
    const [cart,profile]=await Promise.all([
      supabase.from('marketplace_cart_items').select('id,quantity,product:marketplace_products(id,name,description,price_ngn,stock_qty,image_key,is_demo)').eq('user_id',auth.user.id).order('created_at',{ascending:false}),
      supabase.from('profiles').select('full_name,phone,city,state').eq('id',auth.user.id).maybeSingle()
    ]);
    if(cart.error)setError(cart.error.message); else setItems((cart.data||[]) as any);
    if(profile.data){setName(profile.data.full_name||'');setPhone(profile.data.phone||'');setCity(profile.data.city||'Port Harcourt');setState(profile.data.state||'Rivers');}
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);
  const subtotal=useMemo(()=>items.reduce((sum,x)=>sum+(x.product?.price_ngn||0)*x.quantity,0),[items]);
  const total=subtotal?subtotal+DELIVERY:0;

  async function changeQty(item:CartItem,delta:number){
    if(!supabase||!item.product)return;
    setError('');
    const qty=item.quantity+delta;
    if(qty<1){await remove(item.id);return;}
    if(qty>item.product.stock_qty){setError('That quantity exceeds the current preview stock.');return;}
    const {error}=await supabase.from('marketplace_cart_items').update({quantity:qty,updated_at:new Date().toISOString()}).eq('id',item.id);
    if(error)setError(error.message);else setItems(prev=>prev.map(x=>x.id===item.id?{...x,quantity:qty}:x));
  }
  async function remove(id:string){
    if(!supabase)return;
    const {error}=await supabase.from('marketplace_cart_items').delete().eq('id',id);
    if(error)setError(error.message);else setItems(prev=>prev.filter(x=>x.id!==id));
  }

  async function checkout(){
    if(!supabase||!items.length)return;
    setError('');setMessage('');
    if(!name.trim()||!phone.trim()||!address.trim()||!city.trim()||!state.trim()){setError('Please complete your recipient and delivery details.');return;}
    setBusy(true);
    try{
      const {data:orderId,error:orderError}=await supabase.rpc('create_marketplace_order',{
        p_recipient_name:name.trim(),p_phone:phone.trim(),p_delivery_address:address.trim(),
        p_delivery_city:city.trim(),p_delivery_state:state.trim(),p_customer_note:note.trim()||null
      });
      if(orderError)throw orderError;
      const {data:payment,error:paymentError}=await supabase.functions.invoke('marketplace-payment-initiate',{
        body:{order_id:orderId,gateway}
      });
      if(paymentError)throw new Error(paymentError.message||'Could not initialize checkout. Check payment gateway setup.');
      if(payment?.error)throw new Error(payment.error);
      if(!payment?.authorization_url)throw new Error('Payment gateway did not return a checkout link.');
      setMessage('Order created. Opening secure payment checkout…');
      await Linking.openURL(payment.authorization_url);
    }catch(e:any){
      setError(e?.message||'Checkout could not be started. Your cart is still saved. Please try again.');
    }finally{setBusy(false);}
  }

  return <View style={s.page}>
    <View style={s.topbar}><Link href="/marketplace" style={s.back}><Feather name="arrow-left" size={17} color={GREEN}/> Shop</Link><Text style={s.titleBar}>YOUR CART</Text><View style={{width:52}}/></View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.kicker}>GO HANDY CHECKOUT</Text><Text style={s.heading}>Your picks, all in one place.</Text><Text style={s.subheading}>Review your items and delivery details before paying.</Text>
      {loading?<View style={s.center}><ActivityIndicator color={GREEN}/><Text style={s.muted}>Loading your saved cart…</Text></View>:null}
      {!loading&&items.length===0?<View style={s.empty}><Feather name="shopping-bag" size={34} color={GREEN}/><Text style={s.emptyTitle}>Your cart is empty</Text><Text style={s.muted}>Add a few useful things from the shop and they'll show up here.</Text><Link href="/marketplace" style={s.shopLink}>Explore the marketplace →</Link></View>:null}
      {items.length>0?<>
        <View style={s.panel}>
          <View style={s.panelHead}><Text style={s.panelTitle}>Items ({items.reduce((n,x)=>n+x.quantity,0)})</Text><Link href="/marketplace" style={s.addMore}>+ Add more</Link></View>
          {items.map(x=>x.product?<View key={x.id} style={s.item}>
            <Image source={images[x.product.image_key]||images['product-handtools']} style={s.image}/>
            <View style={{flex:1}}>
              <Text style={s.itemName}>{x.product.name}</Text><Text style={s.itemMeta}>Preview listing · Sample seller</Text>
              <Text style={s.itemPrice}>{money(x.product.price_ngn)}</Text>
              <View style={s.itemFoot}>
                <View style={s.qty}><Pressable onPress={()=>void changeQty(x,-1)}><Feather name="minus" size={14} color={GREEN}/></Pressable><Text style={s.qtyText}>{x.quantity}</Text><Pressable onPress={()=>void changeQty(x,1)}><Feather name="plus" size={14} color={GREEN}/></Pressable></View>
                <Pressable onPress={()=>void remove(x.id)}><Text style={s.remove}>Remove</Text></Pressable>
              </View>
            </View>
          </View>:null)}
        </View>
        <View style={s.panel}>
          <Text style={s.panelTitle}>Delivery details</Text>
          <Text style={s.label}>Recipient full name</Text><TextInput value={name} onChangeText={setName} style={s.input} placeholder="Full name"/>
          <Text style={s.label}>Phone number</Text><TextInput value={phone} onChangeText={setPhone} style={s.input} placeholder="080… or +234…" keyboardType="phone-pad"/>
          <Text style={s.label}>Delivery address</Text><TextInput value={address} onChangeText={setAddress} style={[s.input,{minHeight:75,textAlignVertical:'top'}]} placeholder="Street, estate, landmark…" multiline/>
          <View style={s.row}><View style={{flex:1}}><Text style={s.label}>City</Text><TextInput value={city} onChangeText={setCity} style={s.input}/></View><View style={{flex:1}}><Text style={s.label}>State</Text><TextInput value={state} onChangeText={setState} style={s.input}/></View></View>
          <Text style={s.label}>Delivery note (optional)</Text><TextInput value={note} onChangeText={setNote} style={s.input} placeholder="Anything the rider should know?"/>
        </View>
        <View style={s.panel}>
          <Text style={s.panelTitle}>Payment method</Text>
          <Pressable onPress={()=>setGateway('paystack')} style={[s.gateway,gateway==='paystack'&&s.gatewayActive]}><View style={s.radio}>{gateway==='paystack'?<View style={s.radioInner}/>:null}</View><View style={{flex:1}}><Text style={s.gatewayTitle}>Paystack</Text><Text style={s.gatewayCopy}>Cards · Bank transfer · USSD (where enabled)</Text></View><Text style={s.gatewayBrand}>PAYSTACK</Text></Pressable>
          <Pressable onPress={()=>setGateway('flutterwave')} style={[s.gateway,gateway==='flutterwave'&&s.gatewayActive]}><View style={s.radio}>{gateway==='flutterwave'?<View style={s.radioInner}/>:null}</View><View style={{flex:1}}><Text style={s.gatewayTitle}>Flutterwave</Text><Text style={s.gatewayCopy}>Cards · Bank transfer · USSD · OPay · eNaira (eligible channels)</Text></View><Text style={s.gatewayBrand}>FLW</Text></Pressable>
          <View style={s.crypto}><Feather name="lock" size={16} color="#A96A19"/><View style={{flex:1}}><Text style={s.cryptoTitle}>Crypto payments</Text><Text style={s.cryptoCopy}>Not enabled yet. Go Handy will only add this through a properly approved payment partner, with the right Nigerian compliance checks.</Text></View><Text style={s.coming}>LATER</Text></View>
        </View>
        <View style={s.panel}>
          <Text style={s.panelTitle}>Order summary</Text>
          <View style={s.sumRow}><Text style={s.sumLabel}>Items subtotal</Text><Text style={s.sumValue}>{money(subtotal)}</Text></View>
          <View style={s.sumRow}><Text style={s.sumLabel}>Estimated delivery</Text><Text style={s.sumValue}>{money(DELIVERY)}</Text></View>
          <View style={s.divider}/>
          <View style={s.sumRow}><Text style={s.totalLabel}>Total</Text><Text style={s.total}>{money(total)}</Text></View>
          <Text style={s.muted}>Delivery fee is a preview estimate and may change when live vendor fulfilment is activated.</Text>
          <Pressable disabled={busy} onPress={()=>void checkout()} style={[s.payButton,busy&&{opacity:.6}]}>{busy?<ActivityIndicator color={DARK}/>:<><Feather name="shield" size={17} color={DARK}/><Text style={s.payText}>Continue to secure payment</Text></>}</Pressable>
        </View>
      </>:null}
      {!!error?<Text style={s.error}>{error}</Text>:null}
      {!!message?<Text style={s.success}>{message}</Text>:null}
      <Text style={s.safe}>Secure payment · Your order is only marked paid after server-side gateway verification.</Text>
    </ScrollView>
  </View>;
}

const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F4F7F5'},topbar:{height:62,backgroundColor:'#fff',paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#E5ECE7'},back:{fontSize:11,fontWeight:'900',color:GREEN,flexDirection:'row',alignItems:'center',gap:5},titleBar:{fontSize:11,fontWeight:'900',color:DARK,letterSpacing:1.5},content:{padding:17,paddingBottom:44,maxWidth:760,width:'100%',alignSelf:'center'},kicker:{fontSize:8,fontWeight:'900',letterSpacing:1.7,color:GREEN},heading:{fontSize:27,fontWeight:'900',color:DARK,marginTop:6},subheading:{fontSize:11,color:'#75847D',marginTop:5,marginBottom:16},panel:{backgroundColor:'#fff',borderRadius:17,padding:15,borderWidth:1,borderColor:'#E6ECE8',marginBottom:12},panelHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},panelTitle:{fontSize:14,fontWeight:'900',color:DARK,marginBottom:8},addMore:{fontSize:9,fontWeight:'900',color:GREEN},item:{flexDirection:'row',gap:12,paddingVertical:12,borderBottomWidth:1,borderColor:'#EDF1EE'},image:{width:82,height:82,borderRadius:12},itemName:{fontSize:12,fontWeight:'900',color:DARK},itemMeta:{fontSize:8,color:'#87938C',marginTop:4},itemPrice:{fontSize:14,fontWeight:'900',color:GREEN,marginTop:6},itemFoot:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:7},qty:{height:30,borderWidth:1,borderColor:'#E2EAE4',borderRadius:9,paddingHorizontal:9,flexDirection:'row',alignItems:'center',gap:12},qtyText:{fontSize:10,fontWeight:'900',color:DARK},remove:{fontSize:9,fontWeight:'800',color:'#A4453E'},label:{fontSize:10,fontWeight:'800',color:DARK,marginTop:11,marginBottom:5},input:{height:43,borderWidth:1,borderColor:'#E3EAE5',borderRadius:10,paddingHorizontal:11,fontSize:11,color:DARK,backgroundColor:'#FBFCFB'},row:{flexDirection:'row',gap:10},gateway:{flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:'#E6ECE8',borderRadius:12,padding:11,marginTop:8},gatewayActive:{borderColor:GREEN,backgroundColor:'#F1F7F3'},radio:{width:17,height:17,borderRadius:10,borderWidth:1.5,borderColor:GREEN,alignItems:'center',justifyContent:'center'},radioInner:{width:9,height:9,borderRadius:5,backgroundColor:GREEN},gatewayTitle:{fontSize:11,fontWeight:'900',color:DARK},gatewayCopy:{fontSize:8,color:'#738078',marginTop:3},gatewayBrand:{fontSize:8,fontWeight:'900',color:GREEN},crypto:{flexDirection:'row',alignItems:'flex-start',gap:9,backgroundColor:'#FFF7E9',borderRadius:11,padding:11,marginTop:11},cryptoTitle:{fontSize:10,fontWeight:'900',color:'#81541C'},cryptoCopy:{fontSize:8,lineHeight:13,color:'#816B4A',marginTop:3},coming:{fontSize:7,fontWeight:'900',color:'#9C6A24'},sumRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:9},sumLabel:{fontSize:10,color:'#77857D'},sumValue:{fontSize:10,fontWeight:'800',color:DARK},divider:{height:1,backgroundColor:'#E9EFEB',marginTop:13},totalLabel:{fontSize:13,fontWeight:'900',color:DARK},total:{fontSize:20,fontWeight:'900',color:GREEN},muted:{fontSize:8,lineHeight:13,color:'#829188',marginTop:7},payButton:{height:49,backgroundColor:ORANGE,borderRadius:12,marginTop:16,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},payText:{fontSize:11,fontWeight:'900',color:DARK},empty:{alignItems:'center',backgroundColor:'#fff',borderRadius:18,padding:35,marginTop:12},emptyTitle:{fontSize:16,fontWeight:'900',color:DARK,marginTop:12},shopLink:{fontSize:11,fontWeight:'900',color:GREEN,marginTop:16},center:{padding:33,alignItems:'center',gap:10},error:{color:'#9B2C24',backgroundColor:'#FDECEB',padding:12,borderRadius:10,fontSize:10},success:{color:GREEN,backgroundColor:'#E6F4EA',padding:12,borderRadius:10,fontSize:10},safe:{fontSize:8,color:'#829188',textAlign:'center',marginTop:14,lineHeight:13}
});
