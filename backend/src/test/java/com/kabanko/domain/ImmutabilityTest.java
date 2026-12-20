package com.kabanko.domain;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kabanko.domain.dto.CashInRequest;
import com.kabanko.domain.dto.TransactionReceipt;
import com.kabanko.domain.dto.TransferRequest;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ImmutabilityTest {

    @Test
    void transactionAndDtos_areImmutableWithNoPublicSetters() {
        List<Class<?>> dtoClasses = List.of(
                TransferRequest.class,
                CashInRequest.class,
                TransactionReceipt.class
        );

        for (Class<?> dtoClass : dtoClasses) {
            assertThat(Modifier.isFinal(dtoClass.getModifiers()))
                    .as("%s must be final", dtoClass.getSimpleName())
                    .isTrue();

            Field[] fields = dtoClass.getDeclaredFields();
            assertThat(fields).isNotEmpty();
            for (Field field : fields) {
                if (field.isSynthetic()) {
                    continue;
                }
                assertThat(Modifier.isPrivate(field.getModifiers()))
                        .as("%s.%s must be private", dtoClass.getSimpleName(), field.getName())
                        .isTrue();
                assertThat(Modifier.isFinal(field.getModifiers()))
                        .as("%s.%s must be final", dtoClass.getSimpleName(), field.getName())
                        .isTrue();
            }

            assertNoPublicSetters(dtoClass);
        }

        assertNoPublicSetters(Transaction.class);
        assertNoPublicSetters(TransactionEntry.class);
    }

    @Test
    void requestDtos_deserializeViaJacksonWithoutSetters() throws Exception {
        ObjectMapper mapper = new ObjectMapper();

        CashInRequest cashIn = mapper.readValue(
                "{\"amount\": 250.50, \"note\": \"Sweldo\"}",
                CashInRequest.class
        );
        assertThat(cashIn.getAmount()).isEqualByComparingTo("250.50");
        assertThat(cashIn.getNote()).isEqualTo("Sweldo");

        TransferRequest transfer = mapper.readValue(
                "{\"recipientAccountNumber\": \"KBK-1111-2222\", \"amount\": 100.00, \"note\": \"Utang\"}",
                TransferRequest.class
        );
        assertThat(transfer.getRecipientAccountNumber()).isEqualTo("KBK-1111-2222");
        assertThat(transfer.getAmount()).isEqualByComparingTo("100.00");
        assertThat(transfer.getNote()).isEqualTo("Utang");
    }

    private void assertNoPublicSetters(Class<?> targetClass) {
        List<String> publicSetters = Arrays.stream(targetClass.getMethods())
                .filter(m -> Modifier.isPublic(m.getModifiers()))
                .map(Method::getName)
                .filter(name -> name.startsWith("set") && name.length() > 3 && Character.isUpperCase(name.charAt(3)))
                .toList();

        assertThat(publicSetters)
                .as("%s must not expose public setters", targetClass.getSimpleName())
                .isEmpty();
    }
}
