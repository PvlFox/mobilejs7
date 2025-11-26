import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, ScrollView, StyleSheet, Dimensions, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PieChart } from 'react-native-chart-kit';

type TransactionType = 'Доход' | 'Расход';

interface Transaction {
  id: string;
  type: TransactionType;
  name: string;
  amount: number;
  category: string;
  date: string;
  description?: string;
}

const categories = ['Еда', 'Транспорт', 'Развлечения', 'Зарплата', 'Покупки'];
const screenWidth = Dimensions.get('window').width;

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [screen, setScreen] = useState<'dashboard' | 'add' | 'details' | 'stats'>('dashboard');
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);

  const [type, setType] = useState<TransactionType>('Доход');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [description, setDescription] = useState('');
  const [period, setPeriod] = useState<'Неделя'|'Месяц'|'Год'>('Месяц');

  useEffect(() => { loadTransactions(); }, []);

  const loadTransactions = async () => {
    try {
      const data = await AsyncStorage.getItem('transactions');
      if (data) setTransactions(JSON.parse(data));
    } catch {
      Alert.alert('Ошибка', 'Не удалось загрузить данные');
    }
  };

  const saveTransactions = async (newTransactions: Transaction[]) => {
    try {
      await AsyncStorage.setItem('transactions', JSON.stringify(newTransactions));
      setTransactions(newTransactions);
    } catch {
      Alert.alert('Ошибка', 'Не удалось сохранить данные');
    }
  };

  const resetForm = () => {
    setName('');
    setAmount('');
    setCategory(categories[0]);
    setDescription('');
    setType('Доход');
    setSelectedTransaction(null);
  };

  const handleSaveTransaction = () => {
    if (!name.trim()) return Alert.alert('Ошибка', 'Введите название');
    if (!amount.trim()) return Alert.alert('Ошибка', 'Введите сумму');

    const numAmount = parseFloat(amount.replace(',', '.').replace(/\s/g,''));
    if (isNaN(numAmount)) return Alert.alert('Ошибка', 'Сумма должна быть числом');
    if (numAmount <= 0) return Alert.alert('Ошибка', 'Сумма должна быть больше 0');
    if (numAmount > 10000000) return Alert.alert('Ошибка', 'Сумма не должна превышать 10 000 000');

    if (selectedTransaction) {

      const updatedTransactions = transactions.map(t =>
        t.id === selectedTransaction.id
          ? { ...t, type, name, amount: numAmount, category, description }
          : t
      );
      saveTransactions(updatedTransactions);
    } else {

      const newTransaction: Transaction = {
        id: Date.now().toString(),
        type,
        name,
        amount: numAmount,
        category,
        date: new Date().toISOString().split('T')[0],
        description,
      };
      saveTransactions([newTransaction, ...transactions]);
    }

    resetForm();
    setScreen('dashboard');
  };

  const handleDeleteTransaction = (id: string) => {
    Alert.alert(
      'Удаление',
      'Вы уверены, что хотите удалить эту транзакцию?',
      [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Удалить', style: 'destructive', onPress: () => {
          const updated = transactions.filter(t => t.id !== id);
          saveTransactions(updated);
          if (selectedTransaction?.id === id) setSelectedTransaction(null);
          setScreen('dashboard');
        }}
      ]
    );
  };

  const totalIncome = transactions.filter(t => t.type === 'Доход').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'Расход').reduce((sum, t) => sum + t.amount, 0);
  const balance = totalIncome - totalExpense;

  const expenseByCategory = categories.map(cat => transactions.filter(t => t.type==='Расход' && t.category===cat).reduce((sum,t)=>sum+t.amount,0));


  if(screen==='add') return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>{selectedTransaction ? 'Редактировать транзакцию' : 'Добавить транзакцию'}</Text>
      <View style={styles.row}>
        <TouchableOpacity style={[styles.typeBtn, type==='Доход' && styles.typeSelected]} onPress={()=>setType('Доход')}><Text>Доход</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.typeBtn, type==='Расход' && styles.typeSelected]} onPress={()=>setType('Расход')}><Text>Расход</Text></TouchableOpacity>
      </View>
      <TextInput style={styles.input} placeholder="Название" value={name} onChangeText={setName} />
      <TextInput style={styles.input} placeholder="Сумма" value={amount} onChangeText={text=>setAmount(text.replace(/[^0-9.,]/g,''))} keyboardType="numeric"/>
      <Text style={{marginTop:10}}>Категория:</Text>
      {categories.map(cat=>(
        <TouchableOpacity key={cat} style={[styles.categoryBtn, category===cat && styles.typeSelected]} onPress={()=>setCategory(cat)}><Text>{cat}</Text></TouchableOpacity>
      ))}
      <TextInput style={styles.input} placeholder="Описание (опционально)" value={description} onChangeText={setDescription} />
      <TouchableOpacity style={styles.addBtn} onPress={handleSaveTransaction}><Text style={{color:'white'}}>{selectedTransaction ? 'Сохранить изменения' : 'Сохранить'}</Text></TouchableOpacity>
      <TouchableOpacity style={{marginTop:10}} onPress={()=>{
        resetForm();
        setScreen('dashboard');
      }}><Text>Назад</Text></TouchableOpacity>
    </ScrollView>
  );


  if(screen==='details' && selectedTransaction) return (
    <View style={styles.container}>
      <Text style={styles.header}>Детали транзакции</Text>
      <Text>Название: {selectedTransaction.name}</Text>
      <Text>Сумма: {selectedTransaction.amount}</Text>
      <Text>Тип: {selectedTransaction.type}</Text>
      <Text>Категория: {selectedTransaction.category}</Text>
      <Text>Дата: {selectedTransaction.date}</Text>
      <Text>Описание: {selectedTransaction.description||'-'}</Text>
      <TouchableOpacity style={styles.addBtn} onPress={()=>{
        setType(selectedTransaction.type);
        setName(selectedTransaction.name);
        setAmount(selectedTransaction.amount.toString());
        setCategory(selectedTransaction.category);
        setDescription(selectedTransaction.description||'');
        setScreen('add');
      }}><Text style={{color:'white'}}>Редактировать</Text></TouchableOpacity>
      <TouchableOpacity style={[styles.addBtn,{backgroundColor:'#E26A6A', marginTop:10}]} onPress={()=>handleDeleteTransaction(selectedTransaction.id)}><Text style={{color:'white'}}>Удалить</Text></TouchableOpacity>
      <TouchableOpacity style={{marginTop:10}} onPress={()=>setScreen('dashboard')}><Text>Назад</Text></TouchableOpacity>
    </View>
  );


  if(screen==='stats') {
    const pieData = categories.map((cat,i)=>({
      name:cat,
      population:expenseByCategory[i],
      color:['#FF6384','#36A2EB','#FFCE56','#4BC0C0','#9966FF'][i],
      legendFontColor:'#7F7F7F',
      legendFontSize:12
    })).filter(item=>item.population>0);

    return(
      <ScrollView style={styles.container}>
        <Text style={styles.header}>Статистика расходов</Text>

        <Text style={{marginTop:10, fontWeight:'bold'}}>Выберите период:</Text>
        <View style={styles.row}>
          {['Неделя','Месяц','Год'].map(p=>(
            <TouchableOpacity key={p} style={[styles.periodBtn, period===p && styles.typeSelected]} onPress={()=>setPeriod(p as any)}>
              <Text>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <PieChart
          data={pieData}
          width={screenWidth-40}
          height={220}
          chartConfig={{ color: (opacity=1)=>`rgba(0,0,0,${opacity})` }}
          accessor="population"
          backgroundColor="transparent"
          paddingLeft="15"
        />

        <TouchableOpacity style={[styles.statsBtn,{marginTop:10}]} onPress={()=>setScreen('dashboard')}><Text style={{color:'white'}}>Назад</Text></TouchableOpacity>
      </ScrollView>
    );
  }


  return(
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Баланс: {balance}</Text>
      <View style={styles.cardsRow}>
        <View style={styles.card}><Text>Доход: {totalIncome}</Text></View>
        <View style={styles.card}><Text>Расход: {totalExpense}</Text></View>
      </View>
      <TouchableOpacity style={styles.addBtn} onPress={()=>{setType('Доход'); setScreen('add');}}><Text style={{color:'white'}}>Добавить доход</Text></TouchableOpacity>
      <TouchableOpacity style={styles.expenseBtn} onPress={()=>{setType('Расход'); setScreen('add');}}><Text style={{color:'white'}}>Добавить расход</Text></TouchableOpacity>

      <Text style={[styles.header,{marginTop:20}]}>Список транзакций</Text>
      <FlatList
        data={transactions}
        keyExtractor={item=>item.id}
        renderItem={({item})=>(
          <TouchableOpacity style={styles.transaction} onPress={()=>{setSelectedTransaction(item); setScreen('details');}}>
            <Text>{item.name} - <Text style={{color:item.type==='Доход'?'green':'red'}}>{item.amount}</Text> ({item.type})</Text>
            <Text>{item.date}</Text>
          </TouchableOpacity>
        )}
      />
      <TouchableOpacity style={styles.statsBtn} onPress={()=>setScreen('stats')}><Text style={{color:'white'}}>Статистика</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:{flex:1, padding:20, backgroundColor:'#fff'},
  header:{fontSize:24,fontWeight:'bold', marginBottom:10},
  input:{borderWidth:1,borderColor:'#ccc',padding:10,marginVertical:5,borderRadius:5},
  addBtn:{backgroundColor:'#4A90E2', padding:10, alignItems:'center', borderRadius:5, marginTop:10},
  expenseBtn:{backgroundColor:'#E26A6A', padding:10, alignItems:'center', borderRadius:5, marginTop:10},
  statsBtn:{backgroundColor:'#4CAF50', padding:10, alignItems:'center', borderRadius:5, marginTop:10},
  typeBtn:{flex:1,padding:10,borderWidth:1,borderColor:'#ccc',alignItems:'center',margin:2,borderRadius:5},
  typeSelected:{backgroundColor:'#D9D9D9'},
  row:{flexDirection:'row', marginVertical:10},
  categoryBtn:{padding:8,borderWidth:1,borderColor:'#ccc',borderRadius:5,marginVertical:2},
  periodBtn:{flex:1,padding:8,borderWidth:1,borderColor:'#ccc',borderRadius:5,margin:2,alignItems:'center'},
  cardsRow:{flexDirection:'row',justifyContent:'space-between',marginVertical:10},
  card:{flex:1,padding:10,margin:5,backgroundColor:'#eee',borderRadius:5,alignItems:'center'},
  transaction:{padding:10,borderBottomWidth:1,borderBottomColor:'#ccc'}
});
