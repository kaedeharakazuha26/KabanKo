package com.kabanko.domain;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.exception.InsufficientBalanceException;
import com.kabanko.exception.InvalidAmountException;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.math.BigDecimal;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BankAccountOopTest {

    private User newCustomer() {
        return new User("juan", "hashed-secret", "Juan", "Dela Cruz", UserRole.CUSTOMER);
    }

    @Test
    void deposit_validAmount_increasesBalance() {
        BankAccount account = new BankAccount(newCustomer(), "KBK-1234-5678", new BigDecimal("0.00"));

        account.deposit(new BigDecimal("500.00"));

        assertThat(account.getBalance()).isEqualByComparingTo("500.00");
        assertThat(account.getBalance().scale()).isEqualTo(2);
    }

    @Test
    void deposit_rejectsZeroNegativeBelowMinAboveMaxAndThreeDecimals() {
        BankAccount account = new BankAccount(newCustomer(), "KBK-1234-5678", new BigDecimal("100.00"));

        assertThatThrownBy(() -> account.deposit(null))
                .isInstanceOf(InvalidAmountException.class)
                .hasMessageContaining("amount");
        assertThatThrownBy(() -> account.deposit(new BigDecimal("0")))
                .isInstanceOf(InvalidAmountException.class);
        assertThatThrownBy(() -> account.deposit(new BigDecimal("-10")))
                .isInstanceOf(InvalidAmountException.class);
        assertThatThrownBy(() -> account.deposit(new BigDecimal("0.99")))
                .isInstanceOf(InvalidAmountException.class);
        assertThatThrownBy(() -> account.deposit(new BigDecimal("1000000.01")))
                .isInstanceOf(InvalidAmountException.class);
        assertThatThrownBy(() -> account.deposit(new BigDecimal("10.123")))
                .isInstanceOf(InvalidAmountException.class);

        assertThat(account.getBalance()).isEqualByComparingTo("100.00");
    }

    @Test
    void deposit_acceptsMinimumAndMaximumBoundaries() {
        BankAccount account = new BankAccount(newCustomer(), "KBK-1234-5678", new BigDecimal("0.00"));

        account.deposit(new BigDecimal("1.00"));
        assertThat(account.getBalance()).isEqualByComparingTo("1.00");

        account.deposit(new BigDecimal("1000000.00"));
        assertThat(account.getBalance()).isEqualByComparingTo("1000001.00");
    }

    @Test
    void withdraw_sufficientBalance_decreasesBalance() {
        BankAccount account = new BankAccount(newCustomer(), "KBK-1234-5678", new BigDecimal("500.00"));

        account.withdraw(new BigDecimal("200.00"));

        assertThat(account.getBalance()).isEqualByComparingTo("300.00");
        assertThat(account.getBalance().scale()).isEqualTo(2);
    }

    @Test
    void withdraw_insufficientBalance_throwsInsufficientBalanceException() {
        BankAccount account = new BankAccount(newCustomer(), "KBK-1234-5678", new BigDecimal("100.00"));

        assertThatThrownBy(() -> account.withdraw(new BigDecimal("250.00")))
                .isInstanceOf(InsufficientBalanceException.class)
                .extracting("wittyMessage")
                .isEqualTo("Your dreams are bigger than your balance.");

        assertThat(account.getBalance()).isEqualByComparingTo("100.00");
    }

    @Test
    void depositOrWithdraw_disabledAccount_throwsAccountDisabledException() {
        BankAccount account = new BankAccount(newCustomer(), "KBK-1234-5678", new BigDecimal("500.00"));
        account.deactivate();

        assertThat(account.isActive()).isFalse();
        assertThatThrownBy(() -> account.deposit(new BigDecimal("50.00")))
                .isInstanceOf(AccountDisabledException.class);
        assertThatThrownBy(() -> account.withdraw(new BigDecimal("50.00")))
                .isInstanceOf(AccountDisabledException.class);
        assertThat(account.getBalance()).isEqualByComparingTo("500.00");
    }

    @Test
    void bankAccount_hasNoPublicSetBalanceMethod() {
        Method[] methods = BankAccount.class.getMethods();

        assertThat(Arrays.stream(methods)
                .filter(m -> Modifier.isPublic(m.getModifiers()))
                .map(Method::getName))
                .doesNotContain("setBalance", "setAccountNumber");
    }
}
