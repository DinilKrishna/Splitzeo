import { Route, Routes } from 'react-router-dom';
import { Home } from './pages/Home';
import { GroupPage } from './pages/GroupPage';
import { ExpenseFormPage } from './pages/ExpenseFormPage';
import { ExpenseDetailPage } from './pages/ExpenseDetailPage';
import { NotFound } from './pages/NotFound';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/g/:groupId" element={<GroupPage />} />
      <Route path="/g/:groupId/expenses/new" element={<ExpenseFormPage mode="new" />} />
      <Route path="/g/:groupId/expenses/:expenseId" element={<ExpenseDetailPage />} />
      <Route
        path="/g/:groupId/expenses/:expenseId/edit"
        element={<ExpenseFormPage mode="edit" />}
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
