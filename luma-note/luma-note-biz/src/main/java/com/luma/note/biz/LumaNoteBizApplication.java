package com.luma.note.biz;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@MapperScan("com.luma.note.biz.domain.mapper")
@EnableFeignClients(basePackages = "com.luma")
public class LumaNoteBizApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaNoteBizApplication.class, args);
    }

}
